import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  computeResizedDimensions,
  optimizeImageForUpload,
  uploadWeddingDesignAsset,
  WEDDING_ASSETS_BUCKET,
} from '@/features/design/api/designAssetsApi';
import type { TypedSupabaseClient } from '@/lib/supabase/publicClient';

function makeFile(name: string, type: string, sizeBytes: number): File {
  const bytes = new Uint8Array(sizeBytes);
  return new File([bytes], name, { type });
}

interface MockCanvasHarness {
  readonly drawImage: ReturnType<typeof vi.fn>;
  readonly closeBitmap: ReturnType<typeof vi.fn>;
  readonly createImageBitmapMock: ReturnType<typeof vi.fn>;
  readonly getContextMock: ReturnType<typeof vi.fn>;
  readonly createdCanvases: HTMLCanvasElement[];
}

function setupCanvasMocks(options: {
  width: number;
  height: number;
  toBlobImpl?: (mimeType: string, quality?: number) => Blob | null;
  contextNull?: boolean;
  bitmapRejects?: boolean;
}): MockCanvasHarness {
  const drawImage = vi.fn();
  const closeBitmap = vi.fn();
  const createdCanvases: HTMLCanvasElement[] = [];

  const createImageBitmapMock = vi.fn(async () => {
    if (options.bitmapRejects) {
      throw new Error('decode failure');
    }
    return {
      width: options.width,
      height: options.height,
      close: closeBitmap,
    } as unknown as ImageBitmap;
  });

  vi.stubGlobal('createImageBitmap', createImageBitmapMock);

  const getContextMock = vi.fn(() => {
    if (options.contextNull) {
      return null;
    }
    return {
      imageSmoothingEnabled: false,
      imageSmoothingQuality: 'low',
      drawImage,
    } as unknown as CanvasRenderingContext2D;
  });

  const origCreateElement = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation(((tagName: string) => {
    const el = origCreateElement(tagName);
    if (tagName.toLowerCase() === 'canvas') {
      const canvas = el as HTMLCanvasElement;
      canvas.getContext = getContextMock as unknown as HTMLCanvasElement['getContext'];
      canvas.toBlob = vi.fn((callback: BlobCallback, mimeType?: string, quality?: number) => {
        const blob = options.toBlobImpl
          ? options.toBlobImpl(mimeType ?? 'image/png', quality)
          : new Blob([new Uint8Array(2048)], { type: mimeType ?? 'image/webp' });
        callback(blob);
      });
      createdCanvases.push(canvas);
    }
    return el;
  }) as typeof document.createElement);

  return {
    drawImage,
    closeBitmap,
    createImageBitmapMock,
    getContextMock,
    createdCanvases,
  };
}

describe('computeResizedDimensions', () => {
  it('downscales landscape images proportionally', () => {
    expect(computeResizedDimensions(4000, 3000, 1600)).toEqual({
      width: 1600,
      height: 1200,
      resized: true,
    });
  });

  it('downscales portrait images proportionally', () => {
    expect(computeResizedDimensions(2000, 4000, 1600)).toEqual({
      width: 800,
      height: 1600,
      resized: true,
    });
  });

  it('downscales square images proportionally', () => {
    expect(computeResizedDimensions(2048, 2048, 1024)).toEqual({
      width: 1024,
      height: 1024,
      resized: true,
    });
  });

  it('does not upscale images already within the maximum dimension', () => {
    expect(computeResizedDimensions(800, 600, 1600)).toEqual({
      width: 800,
      height: 600,
      resized: false,
    });
  });
});

describe('optimizeImageForUpload', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('bypasses fonts, audio, video backgrounds, and GIFs without invoking canvas', async () => {
    const harness = setupCanvasMocks({ width: 4000, height: 3000 });

    const fontFile = makeFile('custom.ttf', 'font/ttf', 120_000);
    const fontRes = await optimizeImageForUpload(fontFile, 'fonts', {
      ext: 'ttf',
      contentType: 'font/ttf',
    });
    expect(fontRes).toEqual({ body: fontFile, ext: 'ttf', contentType: 'font/ttf' });

    const audioFile = makeFile('song.mp3', 'audio/mpeg', 2_500_000);
    const audioRes = await optimizeImageForUpload(audioFile, 'audio', {
      ext: 'mp3',
      contentType: 'audio/mpeg',
    });
    expect(audioRes).toEqual({ body: audioFile, ext: 'mp3', contentType: 'audio/mpeg' });

    const videoFile = makeFile('loop.mp4', 'video/mp4', 4_000_000);
    const videoRes = await optimizeImageForUpload(videoFile, 'backgrounds', {
      ext: 'mp4',
      contentType: 'video/mp4',
    });
    expect(videoRes).toEqual({ body: videoFile, ext: 'mp4', contentType: 'video/mp4' });

    const gifFile = makeFile('sparkle.gif', 'image/gif', 800_000);
    const gifRes = await optimizeImageForUpload(gifFile, 'milestones', {
      ext: 'gif',
      contentType: 'image/gif',
    });
    expect(gifRes).toEqual({ body: gifFile, ext: 'gif', contentType: 'image/gif' });

    expect(harness.createImageBitmapMock).not.toHaveBeenCalled();
    expect(harness.createdCanvases).toHaveLength(0);
  });

  it('resizes and converts large milestone JPEGs to 1600px max WebP', async () => {
    const compressedBlob = new Blob([new Uint8Array(120_000)], { type: 'image/webp' });
    const harness = setupCanvasMocks({
      width: 4000,
      height: 3000,
      toBlobImpl: () => compressedBlob,
    });

    const input = makeFile('proposal.jpg', 'image/jpeg', 5 * 1024 * 1024);
    const result = await optimizeImageForUpload(input, 'milestones', {
      ext: 'jpg',
      contentType: 'image/jpeg',
    });

    expect(result.ext).toBe('webp');
    expect(result.contentType).toBe('image/webp');
    expect(result.body).toBe(compressedBlob);
    expect(harness.createdCanvases[0]?.width).toBe(1600);
    expect(harness.createdCanvases[0]?.height).toBe(1200);
    expect(harness.drawImage).toHaveBeenCalledTimes(1);
    expect(harness.closeBitmap).toHaveBeenCalledTimes(1);
  });

  it('uses 1920px max for backgrounds and 1024px max for monograms', async () => {
    const bgHarness = setupCanvasMocks({
      width: 3840,
      height: 2160,
      toBlobImpl: () => new Blob([new Uint8Array(90_000)], { type: 'image/webp' }),
    });
    const bgFile = makeFile('backdrop.jpg', 'image/jpeg', 4 * 1024 * 1024);
    await optimizeImageForUpload(bgFile, 'backgrounds', {
      ext: 'jpg',
      contentType: 'image/jpeg',
    });
    expect(bgHarness.createdCanvases[0]?.width).toBe(1920);
    expect(bgHarness.createdCanvases[0]?.height).toBe(1080);

    vi.restoreAllMocks();

    const monoHarness = setupCanvasMocks({
      width: 2048,
      height: 2048,
      toBlobImpl: () => new Blob([new Uint8Array(40_000)], { type: 'image/webp' }),
    });
    const monoFile = makeFile('crest.png', 'image/png', 1 * 1024 * 1024);
    await optimizeImageForUpload(monoFile, 'monograms', {
      ext: 'png',
      contentType: 'image/png',
    });
    expect(monoHarness.createdCanvases[0]?.width).toBe(1024);
    expect(monoHarness.createdCanvases[0]?.height).toBe(1024);
  });

  it('keeps original file when compressed blob is larger or equal', async () => {
    setupCanvasMocks({
      width: 1200,
      height: 800,
      toBlobImpl: () => new Blob([new Uint8Array(300_000)], { type: 'image/webp' }),
    });

    const input = makeFile('already-tight.jpg', 'image/jpeg', 200_000);
    const result = await optimizeImageForUpload(input, 'venues', {
      ext: 'jpg',
      contentType: 'image/jpeg',
    });

    expect(result).toEqual({ body: input, ext: 'jpg', contentType: 'image/jpeg' });
  });

  it('skips re-encoding small images already within category max dimensions', async () => {
    const harness = setupCanvasMocks({ width: 1200, height: 900 });

    const input = makeFile('small.jpg', 'image/jpeg', 120 * 1024);
    const result = await optimizeImageForUpload(input, 'gifts', {
      ext: 'jpg',
      contentType: 'image/jpeg',
    });

    expect(result).toEqual({ body: input, ext: 'jpg', contentType: 'image/jpeg' });
    expect(harness.drawImage).not.toHaveBeenCalled();
    expect(harness.closeBitmap).toHaveBeenCalledTimes(1);
  });

  it('falls back to original file when canvas context is null or decoding fails', async () => {
    setupCanvasMocks({ width: 4000, height: 3000, contextNull: true });
    const input = makeFile('photo.jpg', 'image/jpeg', 2_000_000);
    const nullCtxResult = await optimizeImageForUpload(input, 'milestones', {
      ext: 'jpg',
      contentType: 'image/jpeg',
    });
    expect(nullCtxResult).toEqual({ body: input, ext: 'jpg', contentType: 'image/jpeg' });

    vi.restoreAllMocks();
    setupCanvasMocks({ width: 4000, height: 3000, bitmapRejects: true });
    const decodeErrResult = await optimizeImageForUpload(input, 'milestones', {
      ext: 'jpg',
      contentType: 'image/jpeg',
    });
    expect(decodeErrResult).toEqual({ body: input, ext: 'jpg', contentType: 'image/jpeg' });
  });

  it('falls back to PNG/JPEG when browser does not support WebP canvas encoding', async () => {
    setupCanvasMocks({
      width: 3000,
      height: 2000,
      toBlobImpl: (mimeType) =>
        mimeType === 'image/webp'
          ? new Blob([new Uint8Array(100)], { type: 'image/png' })
          : new Blob([new Uint8Array(80_000)], { type: mimeType }),
    });

    const jpgFile = makeFile('photo.jpg', 'image/jpeg', 2_000_000);
    const jpgResult = await optimizeImageForUpload(jpgFile, 'milestones', {
      ext: 'jpg',
      contentType: 'image/jpeg',
    });
    expect(jpgResult.ext).toBe('jpg');
    expect(jpgResult.contentType).toBe('image/jpeg');

    const pngFile = makeFile('logo.png', 'image/png', 2_000_000);
    const pngResult = await optimizeImageForUpload(pngFile, 'monograms', {
      ext: 'png',
      contentType: 'image/png',
    });
    expect(pngResult.ext).toBe('png');
    expect(pngResult.contentType).toBe('image/png');
  });
});

describe('uploadWeddingDesignAsset', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('uploads compressed WebP body with .webp path while preserving original fileName and cache headers', async () => {
    const webpBlob = new Blob([new Uint8Array(85_000)], { type: 'image/webp' });
    setupCanvasMocks({
      width: 4000,
      height: 3000,
      toBlobImpl: () => webpBlob,
    });

    const uploadMock = vi.fn().mockResolvedValue({ error: null });
    const getPublicUrlMock = vi.fn((storagePath: string) => ({
      data: {
        publicUrl: `https://example.supabase.co/storage/v1/object/public/${WEDDING_ASSETS_BUCKET}/${storagePath}`,
      },
    }));

    const mockClient = {
      storage: {
        from: vi.fn(() => ({
          upload: uploadMock,
          getPublicUrl: getPublicUrlMock,
        })),
      },
    } as unknown as TypedSupabaseClient;

    const input = makeFile('camera-raw.JPG', 'image/jpeg', 6 * 1024 * 1024);
    const result = await uploadWeddingDesignAsset(
      {
        workspaceId: 'ws-1',
        weddingId: 'wed-1',
        category: 'milestones',
        file: input,
      },
      mockClient,
    );

    expect(result.fileName).toBe('camera-raw.JPG');
    expect(result.storagePath).toMatch(/^ws-1\/wed-1\/milestones\/.+\.webp$/);
    expect(result.publicUrl).toContain(result.storagePath);
    expect(uploadMock).toHaveBeenCalledWith(result.storagePath, webpBlob, {
      contentType: 'image/webp',
      cacheControl: '31536000',
      upsert: false,
    });
  });
});
