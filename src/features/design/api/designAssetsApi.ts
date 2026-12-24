import { DesignDomainError } from '@/features/design/api/designErrors';
import { httpsUrlSchema } from '@/features/design/schemas/designSchemas';
import { getOrganizerSupabaseClient } from '@/lib/supabase/organizerClient';
import type { TypedSupabaseClient } from '@/lib/supabase/publicClient';

export const WEDDING_ASSETS_BUCKET = 'wedding-assets' as const;

export type WeddingAssetCategory =
  'backgrounds' | 'fonts' | 'milestones' | 'gifts' | 'monograms' | 'venues' | 'audio';

const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif']);
const MOTION_VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mov']);
const FONT_EXTENSIONS = new Set(['ttf', 'otf', 'woff', 'woff2']);
const AUDIO_EXTENSIONS = new Set(['mp3', 'm4a', 'ogg', 'wav', 'webm', 'aac']);

const MAX_IMAGE_BYTES = 50 * 1024 * 1024; // 50 MiB
const MAX_FONT_BYTES = 15 * 1024 * 1024; // 15 MiB
const MAX_AUDIO_BYTES = 20 * 1024 * 1024; // 20 MiB

const IMAGE_MAX_DIMENSION_BY_CATEGORY: Readonly<Record<WeddingAssetCategory, number>> = {
  backgrounds: 1920,
  monograms: 1024,
  milestones: 1600,
  gifts: 1600,
  venues: 1600,
  fonts: 1600,
  audio: 1600,
};

const WEBP_QUALITY = 0.82;
const JPEG_FALLBACK_QUALITY = 0.84;
const SKIP_COMPRESSION_MAX_BYTES = 150 * 1024; // 150 KiB

const MIME_BY_EXTENSION: Readonly<Record<string, string>> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
  gif: 'image/gif',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  ttf: 'font/ttf',
  otf: 'font/otf',
  woff: 'font/woff',
  woff2: 'font/woff2',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  aac: 'audio/aac',
};

export function isVideoAssetUrl(url: string | null | undefined): boolean {
  if (!url) {
    return false;
  }
  const cleanPath = url.split(/[?#]/)[0] ?? '';
  const ext = extractFileExtension(cleanPath);
  return MOTION_VIDEO_EXTENSIONS.has(ext);
}

export interface UploadedWeddingAsset {
  readonly publicUrl: string;
  readonly storagePath: string;
  readonly fileName: string;
}

export function extractFileExtension(fileName: string): string {
  const trimmed = fileName.trim().toLowerCase();
  const lastDot = trimmed.lastIndexOf('.');
  if (lastDot < 0 || lastDot === trimmed.length - 1) {
    return '';
  }
  return trimmed.slice(lastDot + 1);
}

export function deriveFontDisplayName(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^.]+$/, '');
  const cleaned = withoutExt.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return (cleaned || 'Custom Font').slice(0, 60);
}

export function deriveAudioDisplayTitle(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^.]+$/, '');
  const cleaned = withoutExt.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return (cleaned || 'Wedding Soundtrack').slice(0, 80);
}

export function validateWeddingAssetFile(
  file: File,
  category: WeddingAssetCategory,
):
  | { readonly ok: true; readonly ext: string; readonly contentType: string }
  | { readonly ok: false; readonly message: string } {
  const ext = extractFileExtension(file.name);

  if (category === 'fonts') {
    if (!FONT_EXTENSIONS.has(ext)) {
      return {
        ok: false,
        message: 'Unsupported font format. Please upload a .ttf, .otf, .woff, or .woff2 file.',
      };
    }
    if (file.size <= 0 || file.size > MAX_FONT_BYTES) {
      return {
        ok: false,
        message: 'Font file must be between 1 byte and 15 MB.',
      };
    }
    return {
      ok: true,
      ext,
      contentType: MIME_BY_EXTENSION[ext] ?? 'font/ttf',
    };
  }

  if (category === 'backgrounds') {
    const isImage = IMAGE_EXTENSIONS.has(ext);
    const isVideo = MOTION_VIDEO_EXTENSIONS.has(ext);
    if (!isImage && !isVideo) {
      return {
        ok: false,
        message:
          'Unsupported background format. Please upload a JPG, PNG, WebP, AVIF, GIF, MP4, WebM, or MOV file.',
      };
    }
    if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      return {
        ok: false,
        message: 'Background file must be between 1 byte and 50 MB.',
      };
    }
    return {
      ok: true,
      ext,
      contentType: MIME_BY_EXTENSION[ext] ?? file.type ?? (isVideo ? 'video/mp4' : 'image/jpeg'),
    };
  }

  if (category === 'audio') {
    if (!AUDIO_EXTENSIONS.has(ext)) {
      return {
        ok: false,
        message:
          'Unsupported audio format. Please upload an .mp3, .m4a, .ogg, .wav, .webm, or .aac file.',
      };
    }
    if (file.size <= 0 || file.size > MAX_AUDIO_BYTES) {
      return {
        ok: false,
        message: 'Audio file must be between 1 byte and 20 MB.',
      };
    }
    return {
      ok: true,
      ext,
      contentType:
        ext === 'webm' ? 'audio/webm' : (MIME_BY_EXTENSION[ext] ?? (file.type || 'audio/mpeg')),
    };
  }

  if (!IMAGE_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      message: 'Unsupported image format. Please upload a JPG, PNG, WebP, AVIF, or GIF image.',
    };
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    return {
      ok: false,
      message: 'Image file must be between 1 byte and 50 MB.',
    };
  }

  return {
    ok: true,
    ext,
    contentType: MIME_BY_EXTENSION[ext] ?? file.type ?? 'image/jpeg',
  };
}

function generateAssetUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface ResizedDimensions {
  readonly width: number;
  readonly height: number;
  readonly resized: boolean;
}

export function computeResizedDimensions(
  width: number,
  height: number,
  maxDimension: number,
): ResizedDimensions {
  if (width <= maxDimension && height <= maxDimension) {
    return { width, height, resized: false };
  }
  const scale = maxDimension / Math.max(width, height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    resized: true,
  };
}

export interface PreparedWeddingAsset {
  readonly body: Blob;
  readonly ext: string;
  readonly contentType: string;
}

interface DecodedImageSource {
  readonly source: CanvasImageSource;
  readonly width: number;
  readonly height: number;
  readonly release: () => void;
}

async function decodeImageSource(file: File): Promise<DecodedImageSource | null> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => {
          if (typeof bitmap.close === 'function') {
            bitmap.close();
          }
        },
      };
    } catch {
      return null;
    }
  }

  if (
    typeof Image === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return null;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      const timeoutId = setTimeout(() => {
        reject(new Error('Image decode timed out.'));
      }, 5000);
      element.onload = () => {
        clearTimeout(timeoutId);
        resolve(element);
      };
      element.onerror = () => {
        clearTimeout(timeoutId);
        reject(new Error('Image failed to decode.'));
      };
      element.src = objectUrl;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      release: () => {
        if (typeof URL.revokeObjectURL === 'function') {
          URL.revokeObjectURL(objectUrl);
        }
      },
    };
  } catch {
    if (typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(objectUrl);
    }
    return null;
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

export async function optimizeImageForUpload(
  file: File,
  category: WeddingAssetCategory,
  validated: { readonly ext: string; readonly contentType: string },
): Promise<PreparedWeddingAsset> {
  const original: PreparedWeddingAsset = {
    body: file,
    ext: validated.ext,
    contentType: validated.contentType,
  };

  if (
    category === 'fonts' ||
    category === 'audio' ||
    MOTION_VIDEO_EXTENSIONS.has(validated.ext) ||
    validated.ext === 'gif' ||
    typeof document === 'undefined'
  ) {
    return original;
  }

  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return original;
    }

    const decoded = await decodeImageSource(file);
    if (!decoded) {
      return original;
    }

    try {
      if (decoded.width <= 0 || decoded.height <= 0) {
        return original;
      }

      const maxDimension = IMAGE_MAX_DIMENSION_BY_CATEGORY[category];
      const { width, height, resized } = computeResizedDimensions(
        decoded.width,
        decoded.height,
        maxDimension,
      );

      if (!resized && file.size <= SKIP_COMPRESSION_MAX_BYTES) {
        return original;
      }

      canvas.width = width;
      canvas.height = height;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(decoded.source, 0, 0, width, height);

      let candidate: PreparedWeddingAsset | null = null;
      const webpBlob = await canvasToBlob(canvas, 'image/webp', WEBP_QUALITY);
      if (webpBlob && webpBlob.type === 'image/webp') {
        candidate = {
          body: webpBlob,
          ext: 'webp',
          contentType: 'image/webp',
        };
      } else {
        const preserveAlpha = validated.ext === 'png' || category === 'monograms';
        const fallbackMime = preserveAlpha ? 'image/png' : 'image/jpeg';
        const fallbackExt = preserveAlpha ? 'png' : 'jpg';
        const fallbackBlob = await canvasToBlob(
          canvas,
          fallbackMime,
          preserveAlpha ? undefined : JPEG_FALLBACK_QUALITY,
        );
        if (fallbackBlob && fallbackBlob.size > 0) {
          candidate = {
            body: fallbackBlob,
            ext: fallbackExt,
            contentType: fallbackBlob.type || fallbackMime,
          };
        }
      }

      if (!candidate || candidate.body.size <= 0 || candidate.body.size >= file.size) {
        return original;
      }

      return candidate;
    } finally {
      decoded.release();
    }
  } catch {
    return original;
  }
}

export async function uploadWeddingDesignAsset(
  params: {
    readonly workspaceId: string;
    readonly weddingId: string;
    readonly category: WeddingAssetCategory;
    readonly file: File;
  },
  client: TypedSupabaseClient | null = getOrganizerSupabaseClient(),
): Promise<UploadedWeddingAsset> {
  if (!client) {
    throw new DesignDomainError(
      'UNCONFIGURED',
      'Supabase storage is not configured in this offline environment.',
    );
  }

  const validation = validateWeddingAssetFile(params.file, params.category);
  if (!validation.ok) {
    throw new DesignDomainError('SCHEMA_VALIDATION_FAILED', validation.message);
  }

  const prepared = await optimizeImageForUpload(params.file, params.category, validation);
  const storagePath = `${params.workspaceId}/${params.weddingId}/${params.category}/${generateAssetUuid()}.${prepared.ext}`;

  const { error: uploadError } = await client.storage
    .from(WEDDING_ASSETS_BUCKET)
    .upload(storagePath, prepared.body, {
      contentType: prepared.contentType,
      cacheControl: '31536000',
      upsert: false,
    });

  if (uploadError) {
    throw new DesignDomainError(
      'UNKNOWN',
      uploadError.message || 'Unable to upload asset to storage. Please try again.',
    );
  }

  const { data: urlData } = client.storage.from(WEDDING_ASSETS_BUCKET).getPublicUrl(storagePath);

  const parsedUrl = httpsUrlSchema.safeParse(urlData?.publicUrl ?? '');
  if (!parsedUrl.success) {
    throw new DesignDomainError(
      'SCHEMA_VALIDATION_FAILED',
      'Uploaded asset did not produce a valid https:// public URL.',
    );
  }

  return {
    publicUrl: parsedUrl.data,
    storagePath,
    fileName: params.file.name,
  };
}
