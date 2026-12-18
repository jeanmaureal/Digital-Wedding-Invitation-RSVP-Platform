import { ExternalLink } from 'lucide-react';
import type { JSX } from 'react';
import { OrnamentDivider } from '@/features/design/components/sections/OrnamentDivider';
import { RichMarkdownText } from '@/features/design/components/sections/RichMarkdownText';
import type {
  HeroSectionContent,
  InvitationWeddingMetadata,
  MonogramOrder,
} from '@/features/design/schemas/designSchemas';
import { formatInvitationEventDate } from '@/features/design/themes/dateFormatting';
import { formatMonogramInitials } from '@/features/design/themes/monogramAssets';
import type { OrnamentStyleId } from '@/features/design/themes/themePresets';

export interface HeroSectionProps {
  readonly content: HeroSectionContent;
  readonly wedding: InvitationWeddingMetadata;
  readonly ornamentStyle: OrnamentStyleId;
  readonly monogramOrder?: MonogramOrder | undefined;
  readonly monogramImageUrl?: string | undefined;
  readonly monogramIncludesNames?: boolean | undefined;
  readonly canShowRsvpCta?: boolean | undefined;
  readonly onPrimaryAction?: (() => void) | undefined;
}

export function HeroSection({
  content,
  wedding,
  ornamentStyle,
  monogramOrder = 'partner_one_first',
  monogramImageUrl,
  monogramIncludesNames = false,
  canShowRsvpCta = true,
  onPrimaryAction,
}: HeroSectionProps): JSX.Element {
  const monogram = formatMonogramInitials(
    wedding.partnerOneName,
    wedding.partnerTwoName,
    monogramOrder,
    '',
  );
  const effectiveDate =
    content.displayDateLabel.length > 0
      ? content.displayDateLabel
      : formatInvitationEventDate(wedding.eventDate);
  const effectiveLocation =
    content.locationSummary.length > 0
      ? content.locationSummary
      : wedding.venueLocation || wedding.venueName;

  const isSplit = content.alignment === 'split';
  const showCta = content.showPrimaryCta !== false;
  const externalUrl = content.primaryCtaUrl ?? null;
  const ctaLabel = content.primaryCtaLabel.trim();
  const shouldRenderCta =
    showCta && ctaLabel.length > 0 && (externalUrl !== null || canShowRsvpCta);

  return (
    <header
      data-testid="invitation-section-hero"
      className={`border-b px-6 py-14 sm:px-12 sm:py-20 ${isSplit ? 'text-left' : 'text-center'}`}
      style={{
        backgroundColor: 'var(--inv-surface)',
        borderColor: 'var(--inv-border)',
      }}
    >
      <div className="mx-auto max-w-3xl space-y-5">
        {content.eyebrow ? (
          <p
            className="text-xs font-medium tracking-[0.22em] uppercase"
            style={{ color: 'var(--inv-ink-muted)' }}
          >
            <RichMarkdownText text={content.eyebrow} />
          </p>
        ) : null}

        {!isSplit &&
        monogramImageUrl &&
        !monogramIncludesNames &&
        ornamentStyle !== 'monogram_crest' ? (
          <img
            data-testid="hero-monogram-image"
            src={monogramImageUrl}
            alt={`${monogram || 'Wedding'} monogram`}
            className="mx-auto h-20 w-auto max-w-[160px] object-contain sm:h-24"
          />
        ) : null}

        {!isSplit ? (
          <OrnamentDivider
            styleId={ornamentStyle}
            monogramText={monogram}
            monogramImageUrl={
              ornamentStyle === 'monogram_crest' && !monogramIncludesNames
                ? monogramImageUrl
                : undefined
            }
          />
        ) : null}

        <h1
          data-testid="invitation-hero-headline"
          className="text-4xl leading-tight font-normal tracking-tight sm:text-5xl"
          style={{
            fontFamily: 'var(--inv-font-heading)',
            color: 'var(--inv-ink)',
          }}
        >
          {monogramImageUrl && monogramIncludesNames && !isSplit ? (
            <>
              <img
                data-testid="hero-monogram-image"
                src={monogramImageUrl}
                alt={content.coupleHeadline}
                className="mx-auto h-48 w-auto max-w-[240px] object-contain sm:h-64 sm:max-w-[300px]"
              />
              <span className="sr-only">{content.coupleHeadline}</span>
            </>
          ) : (
            <RichMarkdownText text={content.coupleHeadline} />
          )}
        </h1>

        {content.celebrationSubtitle ? (
          <p className="text-base sm:text-lg" style={{ color: 'var(--inv-ink-muted)' }}>
            <RichMarkdownText text={content.celebrationSubtitle} />
          </p>
        ) : null}

        <div
          className={`flex flex-wrap gap-3 pt-2 text-sm font-medium ${
            isSplit ? 'justify-start' : 'justify-center'
          }`}
        >
          {content.showCountdownBadge ? (
            <span
              className="rounded-full border px-4 py-1.5"
              style={{
                borderColor: 'var(--inv-border)',
                backgroundColor: 'var(--inv-surface-muted)',
                color: 'var(--inv-ink)',
              }}
            >
              {effectiveDate}
            </span>
          ) : (
            <span>{effectiveDate}</span>
          )}

          {effectiveLocation ? (
            <span
              className="rounded-full border px-4 py-1.5"
              style={{
                borderColor: 'var(--inv-border)',
                color: 'var(--inv-ink-muted)',
              }}
            >
              {effectiveLocation}
            </span>
          ) : null}
        </div>

        {shouldRenderCta ? (
          <div className="pt-4">
            {externalUrl !== null ? (
              <a
                href={externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="invitation-hero-cta"
                className="inline-flex items-center justify-center px-6 py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--inv-accent)',
                  color: 'var(--inv-accent-contrast)',
                  borderRadius: 'var(--inv-radius)',
                }}
              >
                <span>{ctaLabel}</span>
                <ExternalLink className="ml-1.5 size-3.5" aria-hidden="true" />
              </a>
            ) : (
              <button
                type="button"
                data-testid="invitation-hero-cta"
                onClick={onPrimaryAction}
                className="inline-flex items-center justify-center px-6 py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--inv-accent)',
                  color: 'var(--inv-accent-contrast)',
                  borderRadius: 'var(--inv-radius)',
                }}
              >
                {ctaLabel}
              </button>
            )}
          </div>
        ) : null}
      </div>
    </header>
  );
}
