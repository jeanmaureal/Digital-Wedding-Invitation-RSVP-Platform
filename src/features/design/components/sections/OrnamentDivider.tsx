import type { JSX } from 'react';
import type { OrnamentStyleId } from '@/features/design/themes/themePresets';

export interface OrnamentDividerProps {
  readonly styleId: OrnamentStyleId;
  readonly monogramText?: string | undefined;
  readonly monogramImageUrl?: string | undefined;
}

export function OrnamentDivider({
  styleId,
  monogramText,
  monogramImageUrl,
}: OrnamentDividerProps): JSX.Element | null {
  if (styleId === 'none') {
    return null;
  }

  if (styleId === 'monogram_crest') {
    return (
      <div
        aria-hidden={monogramImageUrl ? undefined : true}
        className="my-4 flex items-center justify-center gap-3"
        style={{ color: 'var(--inv-accent)' }}
      >
        <span className="h-px w-10 opacity-60" style={{ backgroundColor: 'var(--inv-accent)' }} />
        {monogramImageUrl ? (
          <img
            data-testid="ornament-monogram-image"
            src={monogramImageUrl}
            alt={monogramText ? `${monogramText} monogram` : 'Wedding monogram'}
            className="h-16 w-auto max-w-[140px] object-contain sm:h-20"
          />
        ) : (
          <span
            data-testid="ornament-monogram-text"
            className="inline-flex size-8 items-center justify-center rounded-full border text-xs font-semibold tracking-widest uppercase"
            style={{ borderColor: 'var(--inv-accent)' }}
          >
            {monogramText ?? '✦'}
          </span>
        )}
        <span className="h-px w-10 opacity-60" style={{ backgroundColor: 'var(--inv-accent)' }} />
      </div>
    );
  }

  if (styleId === 'pearl_trio') {
    return (
      <div aria-hidden="true" className="my-4 flex items-center justify-center gap-3">
        <span
          className="h-px w-10 opacity-60"
          style={{
            background: 'linear-gradient(90deg, transparent, #C2A65A)',
          }}
        />
        <span className="flex items-center gap-1.5">
          <span className="rb-pearl rb-pearl-sm" />
          <span className="rb-pearl rb-pearl-md" />
          <span className="rb-pearl rb-pearl-sm" />
        </span>
        <span
          className="h-px w-10 opacity-60"
          style={{
            background: 'linear-gradient(90deg, #C2A65A, transparent)',
          }}
        />
      </div>
    );
  }

  if (styleId === 'botanical_flourish') {
    return (
      <div
        aria-hidden="true"
        className="my-3 flex items-center justify-center gap-2 text-xs tracking-[0.25em]"
        style={{ color: 'var(--inv-accent)' }}
      >
        <span>―</span>
        <span>❧</span>
        <span>―</span>
      </div>
    );
  }

  return (
    <div aria-hidden="true" className="my-3 flex justify-center">
      <span className="h-px w-14 opacity-70" style={{ backgroundColor: 'var(--inv-accent)' }} />
    </div>
  );
}
