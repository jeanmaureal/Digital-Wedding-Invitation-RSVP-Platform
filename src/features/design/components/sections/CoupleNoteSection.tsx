import type { JSX } from 'react';
import { OrnamentDivider } from '@/features/design/components/sections/OrnamentDivider';
import { RichMarkdownText } from '@/features/design/components/sections/RichMarkdownText';
import type { CoupleNoteSectionContent } from '@/features/design/schemas/designSchemas';
import type { OrnamentStyleId } from '@/features/design/themes/themePresets';

export interface CoupleNoteSectionProps {
  readonly content: CoupleNoteSectionContent;
  readonly ornamentStyle: OrnamentStyleId;
}

export function CoupleNoteSection({ content, ornamentStyle }: CoupleNoteSectionProps): JSX.Element {
  const isLeftAligned = content.alignment === 'left';
  const hasSignOff = Boolean(content.closing.trim() || content.signature.trim());

  return (
    <section
      data-testid="invitation-section-couple_note"
      className="border-b px-6 py-14 sm:px-12"
      style={{
        backgroundColor: 'var(--inv-surface)',
        borderColor: 'var(--inv-border)',
      }}
    >
      <div className="mx-auto max-w-2xl">
        <div
          data-testid="couple-note-card"
          className="space-y-6 border px-6 py-9 sm:px-10 sm:py-12"
          style={{
            backgroundColor: 'var(--inv-surface-muted)',
            borderColor: 'var(--inv-border)',
            borderRadius: 'var(--inv-radius)',
          }}
        >
          <div className="space-y-2 text-center">
            {content.eyebrow ? (
              <p
                className="text-[11px] font-medium tracking-[0.24em] uppercase"
                style={{ color: 'var(--inv-accent)' }}
              >
                {content.eyebrow}
              </p>
            ) : null}

            <h2
              className="text-2xl leading-tight font-normal sm:text-3xl"
              style={{ fontFamily: 'var(--inv-font-heading)', color: 'var(--inv-ink)' }}
            >
              {content.heading}
            </h2>

            <OrnamentDivider styleId={ornamentStyle} />
          </div>

          <div className={`space-y-4 ${isLeftAligned ? 'text-left' : 'text-center'}`}>
            {content.salutation ? (
              <p
                className="text-sm font-medium italic sm:text-base"
                style={{ color: 'var(--inv-ink)' }}
              >
                <RichMarkdownText text={content.salutation} />
              </p>
            ) : null}

            <div
              className="text-sm leading-relaxed sm:text-base"
              style={{ color: 'var(--inv-ink-muted)' }}
            >
              <RichMarkdownText text={content.message} multiline className="space-y-3" />
            </div>

            {hasSignOff ? (
              <div className="space-y-1 pt-3">
                {content.closing ? (
                  <p
                    className="text-xs tracking-wide sm:text-sm"
                    style={{ color: 'var(--inv-ink-muted)' }}
                  >
                    {content.closing}
                  </p>
                ) : null}
                {content.signature ? (
                  <p
                    className="text-xl italic sm:text-2xl"
                    style={{ fontFamily: 'var(--inv-font-heading)', color: 'var(--inv-ink)' }}
                  >
                    {content.signature}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
