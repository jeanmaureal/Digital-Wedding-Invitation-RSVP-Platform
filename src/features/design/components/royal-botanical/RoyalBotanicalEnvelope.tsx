import { type JSX, useEffect, useRef, useState } from 'react';
import {
  CornerTulipBranch,
  CurlyGoldArrow,
  EnvelopePearlCharm,
  EnvelopeTulipBouquet,
  RoyalBotanicalFallingPetals,
  WaxSealMonogram,
} from '@/features/design/components/royal-botanical/RoyalBotanicalArt';
import type {
  InvitationWeddingMetadata,
  MonogramOrder,
} from '@/features/design/schemas/designSchemas';
import { formatInvitationEventDate } from '@/features/design/themes/dateFormatting';
import { formatMonogramInitials } from '@/features/design/themes/monogramAssets';

export interface RoyalBotanicalHouseholdContext {
  readonly displayName: string;
  readonly maxAttendees: number;
}

export interface RoyalBotanicalEnvelopeProps {
  readonly wedding: InvitationWeddingMetadata;
  readonly monogramOrder?: MonogramOrder | undefined;
  readonly monogramImageUrl?: string | undefined;
  readonly eyebrow?: string | undefined;
  readonly displayDateLabel?: string | undefined;
  readonly household?: RoyalBotanicalHouseholdContext | undefined;
  readonly isFullPage?: boolean | undefined;
  readonly hasBackgroundMedia?: boolean | undefined;
  readonly onStartOpening?: (() => void) | undefined;
  readonly onOpened: () => void;
}

type EnvelopePhase = 'closed' | 'opening' | 'sliding' | 'open' | 'zooming';

export function RoyalBotanicalEnvelope({
  wedding,
  monogramOrder = 'partner_one_first',
  monogramImageUrl,
  eyebrow,
  displayDateLabel,
  household,
  isFullPage = true,
  hasBackgroundMedia = false,
  onStartOpening,
  onOpened,
}: RoyalBotanicalEnvelopeProps): JSX.Element {
  const [phase, setPhase] = useState<EnvelopePhase>('closed');
  const timersRef = useRef<number[]>([]);

  function clearPendingTimers(): void {
    for (const timerId of timersRef.current) {
      window.clearTimeout(timerId);
    }
    timersRef.current = [];
  }

  useEffect(() => {
    return () => {
      clearPendingTimers();
    };
  }, []);

  const partnerOne = wedding.partnerOneName.trim() || 'Partner One';
  const partnerTwo = wedding.partnerTwoName.trim() || 'Partner Two';
  const monogram = formatMonogramInitials(partnerOne, partnerTwo, monogramOrder, '&');

  const rawDate =
    displayDateLabel && displayDateLabel.trim().length > 0
      ? displayDateLabel.trim()
      : formatInvitationEventDate(wedding.eventDate);
  const uppercaseDate = rawDate.toUpperCase();
  const topEyebrow =
    eyebrow && eyebrow.trim().length > 0
      ? eyebrow.trim()
      : 'YOU ARE CORDIALLY INVITED TO THE WEDDING OF';

  function handleEnvelopeAction(): void {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (phase === 'closed') {
      clearPendingTimers();
      onStartOpening?.();

      if (prefersReducedMotion) {
        setPhase('open');
        return;
      }

      setPhase('opening');

      const t1 = window.setTimeout(() => {
        setPhase('sliding');
      }, 480);

      const t2 = window.setTimeout(() => {
        setPhase('open');
      }, 1080);

      timersRef.current = [t1, t2];
      return;
    }

    if (phase === 'open') {
      clearPendingTimers();

      if (prefersReducedMotion) {
        setPhase('zooming');
        onOpened();
        return;
      }

      setPhase('zooming');

      const t3 = window.setTimeout(() => {
        onOpened();
      }, 680);

      timersRef.current = [t3];
    }
  }

  const isFlapOpen = phase !== 'closed';
  const isCardSliding = phase === 'sliding' || phase === 'open' || phase === 'zooming';
  const isCardPresented = phase === 'open' || phase === 'zooming';
  const isOpen = phase === 'open';
  const isZooming = phase === 'zooming';
  const isInteractive = phase === 'closed' || phase === 'open';

  return (
    <div
      data-testid="royal-botanical-envelope-stage"
      data-envelope-phase={phase}
      className={`${
        hasBackgroundMedia ? 'bg-transparent' : 'rb-envelope-backdrop'
      } relative flex w-full flex-col items-center justify-center overflow-hidden px-4 py-12 sm:px-8 ${
        isFullPage ? 'min-h-screen' : 'min-h-[640px] rounded-xl'
      } ${isZooming ? 'rb-stage-zooming' : ''}`}
    >
      {/* Gentle falling butter-yellow & ivory tulip petals */}
      <RoyalBotanicalFallingPetals />

      {/* Corner botanicals on the cream backdrop */}
      <CornerTulipBranch
        position="top-left"
        className="absolute -top-3 -left-3 z-[1] w-36 opacity-95 sm:w-52 md:w-64"
      />
      <CornerTulipBranch
        position="bottom-right"
        className="absolute -right-3 -bottom-3 z-[1] w-36 opacity-95 sm:w-52 md:w-64"
      />

      {/* Scattered luminous white pearls */}
      <span
        aria-hidden="true"
        className="rb-pearl rb-pearl-md absolute top-[20%] left-[21%] hidden sm:block"
      />
      <span
        aria-hidden="true"
        className="rb-pearl rb-pearl-sm absolute top-[22%] right-[20%] hidden sm:block"
      />
      <span
        aria-hidden="true"
        className="rb-pearl rb-pearl-lg absolute bottom-[22%] left-[17%] hidden sm:block"
      />
      <span
        aria-hidden="true"
        className="rb-pearl rb-pearl-sm absolute right-[26%] bottom-[16%] hidden sm:block"
      />
      <span
        aria-hidden="true"
        className="rb-pearl rb-pearl-md absolute right-[15%] bottom-[28%] hidden sm:block"
      />

      {/* Top invitation title header */}
      <div
        className={`relative z-10 mb-8 text-center transition-all duration-350 sm:mb-10 ${
          isFlapOpen ? 'pointer-events-none -translate-y-3 opacity-0' : 'opacity-100'
        }`}
      >
        <p className="mx-auto max-w-xl text-[11px] leading-relaxed font-medium tracking-[0.28em] uppercase text-[#5E6852] sm:text-xs">
          {topEyebrow}
        </p>
        <p
          className="mt-1.5 text-2xl italic tracking-wide text-[#2F3A26] sm:text-3xl"
          style={{
            fontFamily: "Garamond, 'Baskerville Old Face', 'Palatino Linotype', Georgia, serif",
          }}
        >
          {partnerOne} <span className="text-[#B6984B]">&amp;</span> {partnerTwo}
        </p>
        {household ? (
          <p
            data-testid="envelope-household-greeting"
            className="mt-2 inline-flex items-center gap-2 rounded-full border border-[#DDD3B5] bg-[#FAF6E8]/90 px-4 py-1 text-xs font-medium tracking-wide text-[#4D5A3E]"
          >
            <span className="rb-pearl rb-pearl-xs" aria-hidden="true" />
            <span>For {household.displayName}</span>
            <span className="rb-pearl rb-pearl-xs" aria-hidden="true" />
          </p>
        ) : null}
      </div>

      {/* Interactive 3D Envelope */}
      <button
        type="button"
        data-testid="royal-botanical-envelope-button"
        onClick={handleEnvelopeAction}
        disabled={!isInteractive}
        aria-label={
          phase === 'closed'
            ? `Open wedding invitation envelope for ${partnerOne} and ${partnerTwo}`
            : phase === 'open'
              ? `View full wedding invitation for ${partnerOne} and ${partnerTwo}`
              : `Opening wedding invitation for ${partnerOne} and ${partnerTwo}`
        }
        className={`group relative z-20 w-full max-w-[460px] cursor-pointer text-left transition-transform duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A65A] focus-visible:ring-offset-4 focus-visible:ring-offset-[#F4EFE2] disabled:cursor-default sm:max-w-[520px] ${
          phase === 'closed'
            ? 'translate-y-0 hover:-translate-y-1'
            : phase === 'sliding'
              ? 'translate-y-[16%]'
              : phase === 'open'
                ? 'translate-y-[6%] hover:translate-y-[4.5%]'
                : 'translate-y-0'
        }`}
        style={{ perspective: '1400px' }}
      >
        <div className="relative mx-auto aspect-[1.52/1] w-full rounded-xl">
          {/* Envelope Back Interior */}
          <div
            className={`absolute inset-0 z-[2] rounded-xl transition-all duration-500 ease-out ${
              isZooming ? 'scale-[0.95] opacity-0' : 'scale-100 opacity-100'
            }`}
            style={{
              background: 'linear-gradient(160deg, #334025 0%, #2A351E 100%)',
              boxShadow:
                '0 26px 52px -14px rgba(34, 44, 24, 0.42), 0 10px 20px -8px rgba(34, 44, 24, 0.22)',
            }}
          />

          {/* Sliding Ivory Invitation Letter inside the pocket */}
          <div
            data-testid="royal-botanical-sliding-letter"
            className="absolute right-[4.5%] bottom-[6%] left-[4.5%] h-[88%] rounded-lg border px-4 py-4 text-center sm:px-8 sm:py-6"
            style={{
              backgroundColor: '#FBF9F2',
              borderColor: '#D5BF7D',
              boxShadow: isCardPresented
                ? '0 24px 52px -12px rgba(20, 26, 14, 0.34)'
                : '0 8px 24px -6px rgba(20, 26, 14, 0.25)',
              zIndex: isZooming ? 50 : isCardPresented ? 45 : isCardSliding ? 15 : 8,
              transform: isZooming
                ? 'translateY(0%) scale(2)'
                : isOpen
                  ? 'translateY(-12%) scale(1.08)'
                  : isCardSliding
                    ? 'translateY(-86%) scale(1.01)'
                    : 'translateY(0%) scale(0.97)',
              opacity: isZooming ? 0 : isFlapOpen ? 1 : 0.96,
              transition: isZooming
                ? 'transform 700ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 500ms ease-out, opacity 280ms ease-in 400ms'
                : 'transform 620ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 500ms ease-out, opacity 300ms ease-out',
            }}
          >
            {/* Inner thin gold frame */}
            <div
              className="flex h-full flex-col items-center justify-center rounded-md border px-3 py-4 sm:py-5"
              style={{ borderColor: 'rgba(194, 166, 90, 0.35)' }}
            >
              <p className="text-[9px] font-semibold tracking-[0.26em] uppercase text-[#76806B] sm:text-[10px]">
                THE WEDDING OF
              </p>
              <p
                className="mt-2 text-2xl italic tracking-tight text-[#2F3A26] sm:text-4xl"
                style={{
                  fontFamily:
                    "'Snell Roundhand', 'Brush Script MT', 'Segoe Script', Garamond, Georgia, serif",
                }}
              >
                {partnerOne} <span className="text-[#C2A65A]">&amp;</span> {partnerTwo}
              </p>
              <p className="mt-1.5 text-[10px] font-semibold tracking-[0.22em] uppercase text-[#B7984A] sm:text-xs">
                {uppercaseDate}
              </p>
              {household ? (
                <div className="mt-2 space-y-0.5">
                  <p
                    className="text-xs italic text-[#5C6650] sm:text-sm"
                    style={{
                      fontFamily:
                        "Garamond, 'Baskerville Old Face', 'Palatino Linotype', Georgia, serif",
                    }}
                  >
                    For {household.displayName}
                  </p>
                  <p className="text-[10px] tracking-[0.14em] uppercase text-[#5C6650]">
                    {household.maxAttendees} {household.maxAttendees === 1 ? 'Seat' : 'Seats'}{' '}
                    Reserved
                  </p>
                </div>
              ) : null}
            </div>
          </div>

          {/* Front Left & Right Diagonal Pocket Folds */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-xl transition-all duration-500 ease-out ${
              isZooming ? 'scale-[0.95] opacity-0' : 'scale-100 opacity-100'
            }`}
          >
            {/* Left triangle fold */}
            <div
              className="absolute inset-0"
              style={{
                clipPath: 'polygon(0 0, 52% 53%, 0 100%)',
                background: 'linear-gradient(135deg, #3D4C2F 0%, #344127 100%)',
              }}
            />
            {/* Right triangle fold */}
            <div
              className="absolute inset-0"
              style={{
                clipPath: 'polygon(100% 0, 48% 53%, 100% 100%)',
                background: 'linear-gradient(225deg, #3B4A2D 0%, #313E25 100%)',
              }}
            />
            {/* Bottom triangle fold */}
            <div
              className="absolute inset-0"
              style={{
                clipPath: 'polygon(0 100%, 50% 48%, 100% 100%)',
                background: 'linear-gradient(180deg, #3E4D30 0%, #334026 100%)',
                boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.2)',
              }}
            />
            {/* Crisp fold highlight lines */}
            <svg
              viewBox="0 0 100 66"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full"
            >
              <line
                x1="0"
                y1="66"
                x2="50"
                y2="31.5"
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="0.35"
              />
              <line
                x1="100"
                y1="66"
                x2="50"
                y2="31.5"
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="0.35"
              />
            </svg>

            {/* Bottom-left Butter-Yellow Tulip Bouquet */}
            <EnvelopeTulipBouquet className="absolute bottom-[6%] left-[5%] w-[24%] drop-shadow-sm" />
          </div>

          {/* Top-right Olive Ribbon Bow + Pearl/Heart/Star Charm (above closed flap so bow is never obstructed) */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute top-[5%] right-[4%] z-[35] w-[13%] drop-shadow-sm transition-all duration-500 ease-out ${
              isZooming ? 'scale-[0.95] opacity-0' : 'scale-100 opacity-100'
            }`}
          >
            <EnvelopePearlCharm className="h-auto w-full" />
          </div>

          {/* Top Triangular Flap (3D flip open on click) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-0 left-0 h-[56%] origin-top"
            style={{
              zIndex: isCardSliding ? 5 : 30,
              transform: isFlapOpen ? 'rotateX(180deg)' : 'rotateX(0deg)',
              transformStyle: 'preserve-3d',
              opacity: isZooming ? 0 : 1,
              transition: 'transform 600ms cubic-bezier(0.4, 0, 0.2, 1), opacity 450ms ease-out',
            }}
          >
            {/* Outer face of flap (base at top hinge, tip pointing down when closed) */}
            <div
              className="absolute inset-0 rounded-t-xl"
              style={{
                clipPath: 'polygon(0 0, 100% 0, 50% 100%)',
                background: 'linear-gradient(180deg, #435334 0%, #39482B 100%)',
                filter: 'drop-shadow(0 6px 10px rgba(15, 22, 10, 0.35))',
                backfaceVisibility: 'hidden',
              }}
            />
            {/* Inner face of flap (rotated 180deg around center -> base sits flush on top hinge, tip points UP when open) */}
            <div
              className="absolute inset-0"
              style={{
                clipPath: 'polygon(0 100%, 100% 100%, 50% 0)',
                background: 'linear-gradient(0deg, #3A482C 0%, #485838 100%)',
                transform: 'rotateX(180deg)',
                backfaceVisibility: 'hidden',
              }}
            />
          </div>

          {/* Centered Gold Wax Seal with Monogram */}
          <div
            className={`pointer-events-none absolute top-[50%] left-[50%] z-40 -translate-x-1/2 -translate-y-1/2 transition-all duration-400 ${
              isFlapOpen ? 'scale-75 opacity-0' : 'scale-100 opacity-100 group-hover:scale-105'
            }`}
          >
            <WaxSealMonogram monogram={monogram} imageUrl={monogramImageUrl} />
          </div>
        </div>
      </button>

      {/* Bottom Tap Prompt */}
      <div
        className={`relative z-10 mt-8 text-center transition-all duration-500 sm:mt-10 ${
          isZooming ? 'translate-y-3 opacity-0' : 'opacity-100'
        }`}
      >
        <button
          type="button"
          onClick={handleEnvelopeAction}
          disabled={!isInteractive}
          className="inline-flex cursor-pointer items-center gap-2 text-lg italic tracking-wide text-[#38452B] transition-opacity hover:opacity-80 disabled:cursor-default sm:text-xl"
          style={{
            fontFamily: "Garamond, 'Baskerville Old Face', 'Palatino Linotype', Georgia, serif",
          }}
        >
          <span>
            {phase === 'closed'
              ? 'Tap to Open'
              : phase === 'open'
                ? 'Tap to View Invitation'
                : phase === 'opening' || phase === 'sliding'
                  ? 'Opening Envelope…'
                  : 'Opening Your Invitation…'}
          </span>
          {isInteractive ? <CurlyGoldArrow /> : null}
        </button>
      </div>
    </div>
  );
}
