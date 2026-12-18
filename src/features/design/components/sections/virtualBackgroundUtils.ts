const SUPPORTED_IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif']);

export function buildVirtualBackgroundFilename(
  imageUrl: string,
  label: string,
  index: number,
): string {
  let ext = 'jpg';
  try {
    const pathname = new URL(imageUrl).pathname;
    const lastDot = pathname.lastIndexOf('.');
    if (lastDot >= 0 && lastDot < pathname.length - 1) {
      const candidate = pathname.slice(lastDot + 1).toLowerCase();
      if (SUPPORTED_IMAGE_EXTENSIONS.has(candidate)) {
        ext = candidate;
      }
    }
  } catch {
    // Keep default extension when URL parsing fails.
  }

  const slug = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);

  if (slug) {
    return `${slug}.${ext}`;
  }

  return index === 0 ? `zoom-background.${ext}` : `zoom-background-${index + 1}.${ext}`;
}

export function buildSupabaseDownloadUrl(imageUrl: string, filename: string): string {
  try {
    const parsed = new URL(imageUrl);
    if (parsed.protocol !== 'https:') {
      return imageUrl;
    }
    if (
      parsed.hostname.endsWith('.supabase.co') &&
      parsed.pathname.includes('/storage/v1/object/public/')
    ) {
      parsed.searchParams.set('download', filename);
      return parsed.toString();
    }
    return imageUrl;
  } catch {
    return imageUrl;
  }
}

export async function downloadVirtualBackgroundImage(
  imageUrl: string,
  filename: string,
): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  let parsed: URL;
  try {
    parsed = new URL(imageUrl);
  } catch {
    return;
  }

  if (parsed.protocol !== 'https:') {
    return;
  }

  try {
    const response = await fetch(imageUrl, { mode: 'cors' });
    if (!response.ok) {
      throw new Error('Failed to fetch image.');
    }
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  } catch {
    window.open(buildSupabaseDownloadUrl(imageUrl, filename), '_blank', 'noopener,noreferrer');
  }
}
