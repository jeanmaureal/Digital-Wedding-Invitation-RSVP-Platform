import { useMutation } from '@tanstack/react-query';
import { Check, CheckCircle2, Lock, Pencil, X } from 'lucide-react';
import { type FormEvent, type JSX, useEffect, useState } from 'react';
import type {
  PublicExistingRsvpSubmission,
  PublicHouseholdSummary,
  PublicRsvpContext,
} from '@/features/guests/schemas/publicInvitationSchemas';
import { submitPublicHouseholdRsvp } from '@/features/rsvp/api/publicRsvpApi';
import { translatePublicRsvpError } from '@/features/rsvp/schemas/publicRsvpSchemas';
import type { TypedSupabaseClient } from '@/lib/supabase/publicClient';

export interface RoyalBotanicalRsvpDialogProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly rawToken: string | undefined;
  readonly partnerOneName: string;
  readonly partnerTwoName: string;
  readonly eventDateLabel: string;
  readonly household: PublicHouseholdSummary;
  readonly rsvp: PublicRsvpContext;
  readonly client?: TypedSupabaseClient | null;
  readonly onSubmitted?: (updated: PublicExistingRsvpSubmission) => void;
}

function getSeatOptionLabel(count: number, maxSeats: number): string {
  if (count === 1) {
    return maxSeats === 1 ? '1 Guest (Reserved Seat)' : '1 Guest';
  }
  if (count === maxSeats) {
    return maxSeats === 2
      ? '2 Guests (Both Reserved Seats)'
      : `${count} Guests (All ${maxSeats} Reserved Seats)`;
  }
  return `${count} Guests`;
}

function buildInitialGuestStatusMap(
  household: PublicHouseholdSummary,
  existingSubmission: PublicExistingRsvpSubmission | null,
): Record<string, 'attending' | 'declined'> {
  const initial: Record<string, 'attending' | 'declined'> = {};
  const existingMap = new Map(
    (existingSubmission?.attendees ?? []).map((item) => [item.guestId, item.attendanceStatus]),
  );
  let defaultAttendingAssigned = 0;

  for (const guest of household.guests) {
    const saved = existingMap.get(guest.id);
    if (saved) {
      initial[guest.id] = saved;
    } else if (existingSubmission?.overallStatus === 'declined') {
      initial[guest.id] = 'declined';
    } else if (defaultAttendingAssigned < household.maxAttendees) {
      initial[guest.id] = 'attending';
      defaultAttendingAssigned += 1;
    } else {
      initial[guest.id] = 'declined';
    }
  }

  return initial;
}

function buildInitialGuestDietaryMap(
  household: PublicHouseholdSummary,
  existingSubmission: PublicExistingRsvpSubmission | null,
): Record<string, string> {
  const initial: Record<string, string> = {};
  const existingMap = new Map(
    (existingSubmission?.attendees ?? []).map((item) => [item.guestId, item.dietaryNotes]),
  );
  for (const guest of household.guests) {
    initial[guest.id] = existingMap.get(guest.id) ?? guest.dietaryNotes ?? '';
  }
  return initial;
}

export function RoyalBotanicalRsvpDialog({
  isOpen,
  onClose,
  rawToken,
  partnerOneName,
  partnerTwoName,
  eventDateLabel,
  household,
  rsvp,
  client,
  onSubmitted,
}: RoyalBotanicalRsvpDialogProps): JSX.Element | null {
  const maxSeats = Math.max(1, household.maxAttendees);
  const hasNamedGuests = household.guests.length > 0;

  const [confirmedSubmission, setConfirmedSubmission] =
    useState<PublicExistingRsvpSubmission | null>(rsvp.existingSubmission);
  const [confirmationText, setConfirmationText] = useState<string>(rsvp.confirmationMessage);
  const [isEditing, setIsEditing] = useState<boolean>(rsvp.existingSubmission === null);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Used only when a household has 0 named guests (unnamed seats fallback)
  const [fallbackOverallStatus, setFallbackOverallStatus] = useState<'attending' | 'declined'>(
    rsvp.existingSubmission?.overallStatus ?? 'attending',
  );
  const [fallbackSelectedSeats, setFallbackSelectedSeats] = useState<number>(() => {
    if (rsvp.existingSubmission && rsvp.existingSubmission.overallStatus === 'attending') {
      return Math.min(maxSeats, Math.max(1, rsvp.existingSubmission.attendingCount));
    }
    return maxSeats;
  });

  // Per-individual attendance & dietary notes for named household guests
  const [guestStatusMap, setGuestStatusMap] = useState<Record<string, 'attending' | 'declined'>>(
    () => buildInitialGuestStatusMap(household, rsvp.existingSubmission),
  );
  const [guestDietaryMap, setGuestDietaryMap] = useState<Record<string, string>>(() =>
    buildInitialGuestDietaryMap(household, rsvp.existingSubmission),
  );

  // Additional unnamed plus-one seats (only when organizer enabled allowPlusOnes)
  const [additionalGuestsCount, setAdditionalGuestsCount] = useState<number>(() =>
    rsvp.existingSubmission ? rsvp.existingSubmission.additionalGuestsCount : 0,
  );

  const [answersMap, setAnswersMap] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const ans of rsvp.existingSubmission?.answers ?? []) {
      initial[ans.questionId] = ans.answerText;
    }
    return initial;
  });

  const [wishesNote, setWishesNote] = useState<string>(
    rsvp.existingSubmission?.householdNote ?? '',
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const namedAttendingCount = hasNamedGuests
    ? household.guests.reduce(
        (acc, guest) => acc + ((guestStatusMap[guest.id] ?? 'declined') === 'attending' ? 1 : 0),
        0,
      )
    : 0;

  const maxAdditionalPlusOnes =
    hasNamedGuests && rsvp.allowPlusOnes
      ? Math.max(0, maxSeats - namedAttendingCount)
      : 0;

  const effectiveAdditionalGuests = hasNamedGuests
    ? rsvp.allowPlusOnes && namedAttendingCount > 0
      ? Math.min(additionalGuestsCount, maxAdditionalPlusOnes)
      : 0
    : fallbackOverallStatus === 'attending'
      ? fallbackSelectedSeats
      : 0;

  const totalAttendingSelected = hasNamedGuests
    ? namedAttendingCount + effectiveAdditionalGuests
    : fallbackOverallStatus === 'attending'
      ? fallbackSelectedSeats
      : 0;

  const derivedOverallStatus: 'attending' | 'declined' = hasNamedGuests
    ? totalAttendingSelected > 0
      ? 'attending'
      : 'declined'
    : fallbackOverallStatus;

  const submitMutation = useMutation({
    mutationFn: () =>
      submitPublicHouseholdRsvp({
        rawToken,
        ...(client !== undefined ? { client } : {}),
        payload: {
          overallStatus: derivedOverallStatus,
          additionalGuestsCount:
            derivedOverallStatus === 'attending' ? effectiveAdditionalGuests : 0,
          householdNote: wishesNote.trim().slice(0, 500),
          attendees: household.guests.map((guest) => {
            const status = guestStatusMap[guest.id] ?? 'declined';
            return {
              guestId: guest.id,
              attendanceStatus: status,
              dietaryNotes: status === 'attending' ? (guestDietaryMap[guest.id] ?? '') : '',
            };
          }),
          answers:
            derivedOverallStatus === 'attending'
              ? rsvp.questions.map((question) => ({
                  questionId: question.id,
                  answerText: answersMap[question.id] ?? '',
                }))
              : [],
        },
      }),
    onSuccess: (response) => {
      setValidationError(null);
      setConfirmedSubmission(response.submission);
      setConfirmationText(response.confirmationMessage || rsvp.confirmationMessage);
      setIsEditing(false);
      onSubmitted?.(response.submission);
    },
    onError: (err) => {
      setValidationError(translatePublicRsvpError(err).message);
    },
  });

  if (!isOpen) {
    return null;
  }

  const coupleDisplay = `${partnerOneName} & ${partnerTwoName}`;
  const coupleUpper = coupleDisplay.toUpperCase();
  const guestNameById = new Map(
    household.guests.map((g) => [g.id, `${g.firstName} ${g.lastName}`.trim()]),
  );

  function populateFormFromConfirmed(saved: PublicExistingRsvpSubmission): void {
    setFallbackOverallStatus(saved.overallStatus);
    if (saved.overallStatus === 'attending') {
      setFallbackSelectedSeats(Math.min(maxSeats, Math.max(1, saved.attendingCount)));
    }
    setAdditionalGuestsCount(saved.additionalGuestsCount);
    setWishesNote(saved.householdNote);
    setGuestStatusMap(buildInitialGuestStatusMap(household, saved));
    setGuestDietaryMap(buildInitialGuestDietaryMap(household, saved));

    const nextAnswers: Record<string, string> = {};
    for (const ans of saved.answers) {
      nextAnswers[ans.questionId] = ans.answerText;
    }
    setAnswersMap(nextAnswers);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setValidationError(null);

    if (derivedOverallStatus === 'attending') {
      if (totalAttendingSelected > maxSeats) {
        setValidationError(
          `Your invitation is reserved for up to ${maxSeats} ${maxSeats === 1 ? 'guest' : 'guests'} (${totalAttendingSelected} currently selected).`,
        );
        return;
      }

      for (const question of rsvp.questions) {
        const answerVal = (answersMap[question.id] ?? '').trim();
        if (question.isRequired && !answerVal) {
          setValidationError(`Please answer the required question: "${question.label}".`);
          return;
        }
      }
    }

    submitMutation.mutate();
  }

  return (
    <div
      data-testid="royal-botanical-rsvp-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rb-rsvp-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#232C1C]/55 p-4 backdrop-blur-[3px]"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-[28px] border bg-[#FBF9F2] px-6 py-8 text-[#2F3A26] shadow-[0_28px_64px_-16px_rgba(20,28,14,0.48)] sm:px-9 sm:py-9"
        style={{ borderColor: '#E2D8BC' }}
      >
        {/* Top-right circular close button */}
        <button
          type="button"
          data-testid="rb-rsvp-dialog-close"
          onClick={onClose}
          aria-label="Close RSVP dialog"
          className="absolute top-5 right-5 inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-[#E5DBC0] bg-[#F3EEDB] text-[#4B583D] transition-colors hover:bg-[#EAE2C6]"
        >
          <X className="size-4" aria-hidden="true" />
        </button>

        {/* Dialog Header */}
        <div className="space-y-1.5 text-center">
          <div className="flex items-center justify-center gap-2.5 text-[10px] font-semibold tracking-[0.26em] uppercase text-[#B5974B]">
            <span className="rb-pearl rb-pearl-xs" aria-hidden="true" />
            <span>
              {maxSeats} {maxSeats === 1 ? 'SEAT' : 'SEATS'} RESERVED
            </span>
            <span className="rb-pearl rb-pearl-xs" aria-hidden="true" />
          </div>
          <h2
            id="rb-rsvp-dialog-title"
            className="text-3xl font-normal text-[#2F3A26] sm:text-[34px]"
            style={{
              fontFamily: "Garamond, 'Baskerville Old Face', 'Palatino Linotype', Georgia, serif",
            }}
          >
            Respond to Invitation
          </h2>
          <p className="text-xs tracking-wide text-[#6E7663]">
            {coupleDisplay}
            {eventDateLabel ? ` · ${eventDateLabel}` : ''}
          </p>
        </div>

        {/* Closed RSVP Notice */}
        {!rsvp.isAcceptingResponses ? (
          <div
            role="status"
            data-testid="public-rsvp-closed-banner"
            className="mt-6 flex items-start gap-2.5 rounded-2xl border border-[#E2D8BC] bg-[#F5F0E0] p-4 text-xs leading-relaxed text-[#4B583D]"
          >
            <Lock className="mt-0.5 size-4 shrink-0 text-[#9A8242]" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                {rsvp.closedReason === 'deadline_passed'
                  ? 'The RSVP Deadline Has Passed'
                  : 'Online RSVPs Are Currently Closed'}
              </p>
              <p className="mt-0.5 text-[#69705E]">
                Online changes are locked. Please reach out to {coupleDisplay} directly if your
                plans have changed.
              </p>
            </div>
          </div>
        ) : null}

        {/* Confirmed Response Summary */}
        {confirmedSubmission && (!isEditing || !rsvp.isAcceptingResponses) ? (
          <div
            data-testid="public-rsvp-confirmed-summary"
            className="mt-6 space-y-5 rounded-2xl border border-[#DFC97B] bg-[#FAF4D7]/70 p-5 text-center"
          >
            <div className="flex flex-col items-center gap-2">
              <CheckCircle2 className="size-8 text-[#3E4C30]" aria-hidden="true" />
              <p
                className="text-2xl font-normal text-[#2F3A26]"
                style={{
                  fontFamily:
                    "Garamond, 'Baskerville Old Face', 'Palatino Linotype', Georgia, serif",
                }}
              >
                {confirmedSubmission.overallStatus === 'attending'
                  ? 'We Cannot Wait to Celebrate With You'
                  : 'Thank You for Letting Us Know'}
              </p>
              <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#9A8242]">
                {confirmedSubmission.overallStatus === 'attending'
                  ? `Confirmed · ${confirmedSubmission.attendingCount} ${confirmedSubmission.attendingCount === 1 ? 'Guest' : 'Guests'} Attending`
                  : 'Regretfully Declined'}
              </p>
              {confirmationText ? (
                <p className="mt-1 text-xs leading-relaxed text-[#5C6650]">{confirmationText}</p>
              ) : null}
            </div>

            {confirmedSubmission.attendees.length > 0 ? (
              <ul className="divide-y divide-[#E8DFC7] rounded-xl border border-[#E8DFC7] bg-[#FBF9F2] text-left text-xs">
                {confirmedSubmission.attendees.map((att) => (
                  <li
                    key={att.guestId}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                  >
                    <span className="font-medium text-[#2F3A26]">
                      {guestNameById.get(att.guestId) ?? 'Invited Guest'}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.14em] uppercase ${
                        att.attendanceStatus === 'attending'
                          ? 'border border-[#D4BE6A] bg-[#FAF2CE] text-[#3E4C30]'
                          : 'border border-[#DDD6C3] bg-[#F3EFE2] text-[#6E7663]'
                      }`}
                    >
                      {att.attendanceStatus === 'attending' ? 'Attending' : 'Declined'}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}

            {confirmedSubmission.householdNote ? (
              <p className="rounded-xl border border-[#E8DFC7] bg-[#FBF9F2] px-4 py-3 text-xs italic text-[#5C6650]">
                &ldquo;{confirmedSubmission.householdNote}&rdquo;
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {rsvp.isAcceptingResponses ? (
                <button
                  type="button"
                  data-testid="public-rsvp-edit-button"
                  onClick={() => {
                    populateFormFromConfirmed(confirmedSubmission);
                    setValidationError(null);
                    setIsEditing(true);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D4BE6A] bg-[#FBF9F2] px-5 py-2 text-[11px] font-semibold tracking-[0.18em] uppercase text-[#3E4C30] transition-colors hover:bg-[#F3ECD6]"
                >
                  <Pencil className="size-3.5" aria-hidden="true" />
                  <span>Update Response</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-full bg-[#3E4C30] px-6 py-2 text-[11px] font-semibold tracking-[0.18em] uppercase text-[#FBF9F2] transition-opacity hover:opacity-90"
              >
                Back to Invitation
              </button>
            </div>
          </div>
        ) : null}

        {/* Interactive RSVP Form */}
        {rsvp.isAcceptingResponses && (isEditing || !confirmedSubmission) ? (
          <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-5">
            {hasNamedGuests ? (
              <div className="space-y-3">
                {/* Per-Guest Section Header & Live Capacity Counter */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-[#3E4C30]">
                    SELECT ATTENDANCE FOR EACH GUEST
                  </p>
                  <span
                    data-testid="rb-rsvp-live-capacity"
                    className={`rounded-full border px-3 py-0.5 text-[10px] font-semibold tracking-[0.14em] uppercase ${
                      totalAttendingSelected > maxSeats
                        ? 'border-red-300 bg-red-50 text-red-700'
                        : 'border-[#DFC97B] bg-[#FAF2CE]/80 text-[#3E4C30]'
                    }`}
                  >
                    {totalAttendingSelected} of {maxSeats}{' '}
                    {maxSeats === 1 ? 'Seat' : 'Seats'} Attending
                  </span>
                </div>

                {/* Read-only Guest Cards with Per-Individual Attendance Toggle */}
                <div className="space-y-3">
                  {household.guests.map((guest) => {
                    const memberStatus = guestStatusMap[guest.id] ?? 'declined';
                    const isAttending = memberStatus === 'attending';
                    const fullName = `${guest.firstName} ${guest.lastName}`.trim();

                    return (
                      <div
                        key={guest.id}
                        data-testid={`rb-rsvp-guest-card-${guest.id}`}
                        className="space-y-3 rounded-2xl border border-[#E2D8BC] bg-[#F7F3E7]/85 p-4 transition-colors"
                      >
                        {/* Read-Only Guest Name (editing not allowed) */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              data-testid={`rb-rsvp-guest-name-${guest.id}`}
                              className="text-lg font-medium text-[#2F3A26]"
                              style={{
                                fontFamily:
                                  "Garamond, 'Baskerville Old Face', 'Palatino Linotype', Georgia, serif",
                              }}
                            >
                              {fullName}
                            </span>
                            {guest.isChild ? (
                              <span className="rounded-full border border-[#DDD3B5] bg-[#FBF9F2] px-2 py-0.5 text-[9px] font-semibold tracking-[0.14em] uppercase text-[#6E7663]">
                                Child
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {/* Individual 2-Card Attendance Toggle */}
                        <div
                          className="grid grid-cols-2 gap-2.5"
                          role="group"
                          aria-label={`Attendance for ${fullName}`}
                        >
                          <button
                            type="button"
                            data-testid={`rb-rsvp-guest-attending-${guest.id}`}
                            aria-pressed={isAttending}
                            onClick={() =>
                              setGuestStatusMap((prev) => ({
                                ...prev,
                                [guest.id]: 'attending',
                              }))
                            }
                            className="cursor-pointer rounded-xl border px-3 py-2.5 text-center transition-all"
                            style={
                              isAttending
                                ? {
                                    backgroundColor: '#FAF2CE',
                                    borderColor: '#D4BE6A',
                                    boxShadow: '0 4px 12px -6px rgba(194, 166, 90, 0.45)',
                                  }
                                : {
                                    backgroundColor: '#FBF9F2',
                                    borderColor: '#E4DABF',
                                  }
                            }
                          >
                            <span
                              className="inline-flex items-center justify-center gap-1 text-sm font-medium text-[#2F3A26] sm:text-base"
                              style={{
                                fontFamily:
                                  "Garamond, 'Baskerville Old Face', 'Palatino Linotype', Georgia, serif",
                              }}
                            >
                              {isAttending ? (
                                <Check className="size-3.5 text-[#3E4C30]" aria-hidden="true" />
                              ) : null}
                              <span>Joyfully Accepts</span>
                            </span>
                            <span className="mt-0.5 block text-[9px] font-semibold tracking-[0.16em] uppercase text-[#7A826F]">
                              WILL ATTEND
                            </span>
                          </button>

                          <button
                            type="button"
                            data-testid={`rb-rsvp-guest-declined-${guest.id}`}
                            aria-pressed={!isAttending}
                            onClick={() =>
                              setGuestStatusMap((prev) => ({
                                ...prev,
                                [guest.id]: 'declined',
                              }))
                            }
                            className="cursor-pointer rounded-xl border px-3 py-2.5 text-center transition-all"
                            style={
                              !isAttending
                                ? {
                                    backgroundColor: '#EDE8D8',
                                    borderColor: '#A9B29D',
                                    boxShadow: '0 4px 12px -6px rgba(62, 76, 48, 0.25)',
                                  }
                                : {
                                    backgroundColor: '#FBF9F2',
                                    borderColor: '#E4DABF',
                                  }
                            }
                          >
                            <span
                              className="inline-flex items-center justify-center gap-1 text-sm font-medium text-[#2F3A26] sm:text-base"
                              style={{
                                fontFamily:
                                  "Garamond, 'Baskerville Old Face', 'Palatino Linotype', Georgia, serif",
                              }}
                            >
                              {!isAttending ? (
                                <Check className="size-3.5 text-[#5C6650]" aria-hidden="true" />
                              ) : null}
                              <span>Regretfully Declines</span>
                            </span>
                            <span className="mt-0.5 block text-[9px] font-semibold tracking-[0.16em] uppercase text-[#7A826F]">
                              UNABLE TO ATTEND
                            </span>
                          </button>
                        </div>

                        {/* Optional Per-Guest Dietary Notes when attending */}
                        {isAttending && rsvp.showDietaryNotes ? (
                          <input
                            type="text"
                            data-testid={`rb-rsvp-guest-dietary-${guest.id}`}
                            aria-label={`Dietary notes for ${fullName}`}
                            value={guestDietaryMap[guest.id] ?? ''}
                            onChange={(event) =>
                              setGuestDietaryMap((prev) => ({
                                ...prev,
                                [guest.id]: event.target.value,
                              }))
                            }
                            placeholder="Dietary restrictions or allergies (optional)"
                            maxLength={300}
                            className="w-full rounded-xl border border-[#E6DDC4] bg-[#FBF9F2] px-3.5 py-2 text-xs text-[#2F3A26] placeholder:text-[#969D8B] focus:border-[#C2A65A] focus:outline-none"
                          />
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                {/* Optional Plus-One Seat Selector when enabled by organizer */}
                {rsvp.allowPlusOnes && namedAttendingCount > 0 && maxAdditionalPlusOnes > 0 ? (
                  <div className="space-y-1.5 pt-1">
                    <label
                      htmlFor="rb-rsvp-plus-ones"
                      className="block text-[10px] font-semibold tracking-[0.16em] uppercase text-[#3E4C30]"
                    >
                      ADDITIONAL PLUS-ONE GUESTS
                    </label>
                    <select
                      id="rb-rsvp-plus-ones"
                      data-testid="rb-rsvp-plus-ones"
                      value={effectiveAdditionalGuests}
                      onChange={(event) => setAdditionalGuestsCount(Number(event.target.value))}
                      className="w-full rounded-xl border border-[#E0D6B8] bg-[#F5F0E0] px-4 py-3 text-sm text-[#2F3A26] focus:border-[#C2A65A] focus:outline-none focus:ring-2 focus:ring-[#C2A65A]/30"
                    >
                      {Array.from({ length: maxAdditionalPlusOnes + 1 }, (_, count) => count).map(
                        (count) => (
                          <option key={count} value={count}>
                            {count === 0
                              ? 'No additional guests'
                              : `${count} additional ${count === 1 ? 'guest' : 'guests'}`}
                          </option>
                        ),
                      )}
                    </select>
                  </div>
                ) : null}
              </div>
            ) : (
              /* Fallback when a household has 0 named guests */
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    data-testid="rsvp-overall-attending-button"
                    onClick={() => setFallbackOverallStatus('attending')}
                    className="cursor-pointer rounded-2xl border px-3 py-4 text-center transition-all"
                    style={
                      fallbackOverallStatus === 'attending'
                        ? {
                            backgroundColor: '#FAF2CE',
                            borderColor: '#D4BE6A',
                            boxShadow: '0 4px 12px -6px rgba(194, 166, 90, 0.45)',
                          }
                        : {
                            backgroundColor: '#F7F3E7',
                            borderColor: '#E4DABF',
                          }
                    }
                  >
                    <span
                      className="block text-base font-medium text-[#2F3A26] sm:text-lg"
                      style={{
                        fontFamily:
                          "Garamond, 'Baskerville Old Face', 'Palatino Linotype', Georgia, serif",
                      }}
                    >
                      Joyfully Accepts
                    </span>
                    <span className="mt-0.5 block text-[9px] font-semibold tracking-[0.18em] uppercase text-[#7A826F] sm:text-[10px]">
                      WE&rsquo;LL BE THERE!
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="rsvp-overall-declined-button"
                    onClick={() => setFallbackOverallStatus('declined')}
                    className="cursor-pointer rounded-2xl border px-3 py-4 text-center transition-all"
                    style={
                      fallbackOverallStatus === 'declined'
                        ? {
                            backgroundColor: '#EDE8D8',
                            borderColor: '#A9B29D',
                            boxShadow: '0 4px 12px -6px rgba(62, 76, 48, 0.25)',
                          }
                        : {
                            backgroundColor: '#F7F3E7',
                            borderColor: '#E4DABF',
                          }
                    }
                  >
                    <span
                      className="block text-base font-medium text-[#2F3A26] sm:text-lg"
                      style={{
                        fontFamily:
                          "Garamond, 'Baskerville Old Face', 'Palatino Linotype', Georgia, serif",
                      }}
                    >
                      Regretfully Declines
                    </span>
                    <span className="mt-0.5 block text-[9px] font-semibold tracking-[0.18em] uppercase text-[#7A826F] sm:text-[10px]">
                      SENDING WARM WISHES
                    </span>
                  </button>
                </div>

                {fallbackOverallStatus === 'attending' ? (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="rb-rsvp-seat-count"
                      className="block text-[10px] font-semibold tracking-[0.16em] uppercase text-[#3E4C30]"
                    >
                      HOW MANY OF YOUR {maxSeats} RESERVED {maxSeats === 1 ? 'SEAT' : 'SEATS'} WILL
                      ATTEND?
                    </label>
                    <select
                      id="rb-rsvp-seat-count"
                      data-testid="rb-rsvp-seat-count"
                      value={fallbackSelectedSeats}
                      onChange={(event) => setFallbackSelectedSeats(Number(event.target.value))}
                      className="w-full rounded-xl border border-[#E0D6B8] bg-[#F5F0E0] px-4 py-3 text-sm text-[#2F3A26] focus:border-[#C2A65A] focus:outline-none focus:ring-2 focus:ring-[#C2A65A]/30"
                    >
                      {Array.from({ length: maxSeats }, (_, idx) => maxSeats - idx).map((count) => (
                        <option key={count} value={count}>
                          {getSeatOptionLabel(count, maxSeats)}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
              </div>
            )}

            {/* Custom Organizer Questions (shown when at least one guest is attending) */}
            {derivedOverallStatus === 'attending' && rsvp.questions.length > 0 ? (
              <div className="space-y-4">
                {rsvp.questions.map((question) => (
                  <div key={question.id} className="space-y-1.5">
                    <label
                      htmlFor={`rb-rsvp-question-${question.id}`}
                      className="block text-[10px] font-semibold tracking-[0.16em] uppercase text-[#3E4C30]"
                    >
                      {question.label}
                      {question.isRequired ? <span className="ml-1 text-[#B5974B]">*</span> : null}
                    </label>
                    {question.questionType === 'single_select' && question.options.length > 0 ? (
                      <select
                        id={`rb-rsvp-question-${question.id}`}
                        value={answersMap[question.id] ?? ''}
                        onChange={(event) =>
                          setAnswersMap((prev) => ({
                            ...prev,
                            [question.id]: event.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#E0D6B8] bg-[#F5F0E0] px-4 py-3 text-sm text-[#2F3A26] focus:border-[#C2A65A] focus:outline-none focus:ring-2 focus:ring-[#C2A65A]/30"
                      >
                        <option value="">Select an option…</option>
                        {question.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : question.questionType === 'boolean' ? (
                      <select
                        id={`rb-rsvp-question-${question.id}`}
                        value={answersMap[question.id] ?? ''}
                        onChange={(event) =>
                          setAnswersMap((prev) => ({
                            ...prev,
                            [question.id]: event.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-[#E0D6B8] bg-[#F5F0E0] px-4 py-3 text-sm text-[#2F3A26] focus:border-[#C2A65A] focus:outline-none focus:ring-2 focus:ring-[#C2A65A]/30"
                      >
                        <option value="">Select Yes or No…</option>
                        <option value="yes">Yes</option>
                        <option value="no">No</option>
                      </select>
                    ) : (
                      <input
                        id={`rb-rsvp-question-${question.id}`}
                        type="text"
                        value={answersMap[question.id] ?? ''}
                        onChange={(event) =>
                          setAnswersMap((prev) => ({
                            ...prev,
                            [question.id]: event.target.value,
                          }))
                        }
                        maxLength={500}
                        placeholder="Your answer…"
                        className="w-full rounded-xl border border-[#E0D6B8] bg-[#F5F0E0] px-4 py-3 text-sm text-[#2F3A26] placeholder:text-[#969D8B] focus:border-[#C2A65A] focus:outline-none focus:ring-2 focus:ring-[#C2A65A]/30"
                      />
                    )}
                  </div>
                ))}
              </div>
            ) : null}

            {/* Wishes / Note Textarea */}
            <div className="space-y-1.5">
              <label
                htmlFor="rb-rsvp-wishes"
                className="block text-[10px] font-semibold tracking-[0.16em] uppercase text-[#3E4C30]"
              >
                WISHES FOR {coupleUpper} (OPTIONAL)
              </label>
              <textarea
                id="rb-rsvp-wishes"
                data-testid="rb-rsvp-wishes"
                rows={3}
                maxLength={500}
                value={wishesNote}
                onChange={(event) => setWishesNote(event.target.value)}
                placeholder="Leave a blessing or song request…"
                className="w-full resize-y rounded-xl border border-[#E0D6B8] bg-[#F5F0E0] px-4 py-3 text-sm text-[#2F3A26] placeholder:text-[#969D8B] focus:border-[#C2A65A] focus:outline-none focus:ring-2 focus:ring-[#C2A65A]/30"
              />
            </div>

            {validationError ? (
              <p
                role="alert"
                data-testid="rb-rsvp-error"
                className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs text-red-800"
              >
                {validationError}
              </p>
            ) : null}

            {/* Full-Width Deep Olive Submit Pill */}
            <button
              type="submit"
              data-testid="rsvp-submit-button"
              disabled={submitMutation.isPending}
              className="w-full cursor-pointer rounded-full bg-[#3E4C30] py-3.5 text-xs font-semibold tracking-[0.24em] uppercase text-[#FBF9F2] shadow-md transition-all hover:opacity-95 disabled:cursor-wait disabled:opacity-70"
            >
              {submitMutation.isPending
                ? 'SENDING RESPONSE…'
                : confirmedSubmission
                  ? 'UPDATE RESPONSE'
                  : 'SEND RESPONSE'}
            </button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
