import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  PublicHouseholdSummary,
  PublicRsvpContext,
} from '@/features/guests/schemas/publicInvitationSchemas';
import { RoyalBotanicalRsvpDialog } from '@/features/rsvp/components/public/RoyalBotanicalRsvpDialog';
import type { TypedSupabaseClient } from '@/lib/supabase/publicClient';

const SECRET_TOKEN = 'RoyalBotanicalRsvpToken256BitBase64Url_9911';
const G1_ID = '11111111-2222-4333-8444-555555555501';
const G2_ID = '11111111-2222-4333-8444-555555555502';

const TEST_HOUSEHOLD: PublicHouseholdSummary = {
  displayName: 'The Reyes Family',
  maxAttendees: 2,
  expiresAt: null,
  guests: [
    { id: G1_ID, firstName: 'Ana', lastName: 'Reyes', isChild: false, dietaryNotes: '' },
    { id: G2_ID, firstName: 'Marco', lastName: 'Reyes', isChild: false, dietaryNotes: '' },
  ],
};

const OPEN_RSVP_CONTEXT: PublicRsvpContext = {
  isAcceptingResponses: true,
  closedReason: null,
  rsvpDeadline: '2027-01-10T15:59:00.000Z',
  timezone: 'Asia/Manila',
  allowPlusOnes: false,
  showDietaryNotes: true,
  confirmationMessage: 'Thank you for responding!',
  questions: [],
  existingSubmission: null,
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('RoyalBotanicalRsvpDialog — Per-Individual Attendance & Read-Only Guest Names', () => {
  it('renders read-only guest names with per-individual attendance toggles and submits individual statuses', async () => {
    const user = userEvent.setup();
    let rpcCallCount = 0;

    const rpcMock = vi.fn(async (_fn: string, args: { p_token: string; p_payload: unknown }) => {
      rpcCallCount += 1;
      const payload = args.p_payload as {
        overallStatus: 'attending' | 'declined';
        householdNote: string;
        attendees: Array<{
          guestId: string;
          attendanceStatus: 'attending' | 'declined';
          dietaryNotes: string;
        }>;
      };

      const attendingCount = payload.attendees.filter(
        (item) => item.attendanceStatus === 'attending',
      ).length;

      return {
        data: {
          confirmationMessage: OPEN_RSVP_CONTEXT.confirmationMessage,
          submission: {
            overallStatus: payload.overallStatus,
            attendingCount,
            additionalGuestsCount: 0,
            householdNote: payload.householdNote,
            responseVersion: rpcCallCount,
            submittedAt: '2026-11-29T13:00:00.000Z',
            updatedAt: '2026-11-29T13:00:00.000Z',
            attendees: payload.attendees,
            answers: [],
          },
        },
        error: null,
      };
    });

    const mockClient = { rpc: rpcMock } as unknown as TypedSupabaseClient;
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={queryClient}>
        <RoyalBotanicalRsvpDialog
          isOpen
          onClose={vi.fn()}
          rawToken={SECRET_TOKEN}
          partnerOneName="Sherwin"
          partnerTwoName="Jelly"
          eventDateLabel="January 25, 2027"
          household={TEST_HOUSEHOLD}
          rsvp={OPEN_RSVP_CONTEXT}
          client={mockClient}
        />
      </QueryClientProvider>,
    );

    // Guest names are read-only text (not editable inputs)
    const anaName = screen.getByTestId(`rb-rsvp-guest-name-${G1_ID}`);
    const marcoName = screen.getByTestId(`rb-rsvp-guest-name-${G2_ID}`);
    expect(anaName).toHaveTextContent('Ana Reyes');
    expect(marcoName).toHaveTextContent('Marco Reyes');
    expect(anaName.tagName).not.toBe('INPUT');
    expect(marcoName.tagName).not.toBe('INPUT');
    expect(screen.queryByDisplayValue('Ana Reyes')).not.toBeInTheDocument();
    expect(screen.queryByDisplayValue('Marco Reyes')).not.toBeInTheDocument();

    // Default: both reserved seats start attending
    expect(screen.getByTestId('rb-rsvp-live-capacity')).toHaveTextContent(
      '2 of 2 Guests Attending',
    );

    // Toggle Marco individually to Regretfully Declines while Ana stays Joyfully Accepts
    await user.click(screen.getByTestId(`rb-rsvp-guest-declined-${G2_ID}`));
    expect(screen.getByTestId('rb-rsvp-live-capacity')).toHaveTextContent(
      '1 of 2 Guests Attending',
    );
    expect(screen.getByTestId(`rb-rsvp-guest-attending-${G1_ID}`)).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByTestId(`rb-rsvp-guest-declined-${G2_ID}`)).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Add dietary note for Ana only (Marco's dietary input is hidden when declined)
    expect(screen.queryByTestId(`rb-rsvp-guest-dietary-${G2_ID}`)).not.toBeInTheDocument();
    await user.type(screen.getByTestId(`rb-rsvp-guest-dietary-${G1_ID}`), 'No shellfish');
    await user.click(screen.getByTestId('rsvp-submit-button'));

    expect(await screen.findByTestId('public-rsvp-confirmed-summary')).toHaveTextContent(
      'Confirmed · 1 Guest Attending',
    );
    expect(screen.getByTestId('public-rsvp-confirmed-summary')).toHaveTextContent('Ana Reyes');
    expect(screen.getByTestId('public-rsvp-confirmed-summary')).toHaveTextContent('Marco Reyes');

    expect(rpcMock).toHaveBeenCalledWith('submit_household_rsvp', {
      p_token: SECRET_TOKEN,
      p_payload: {
        overallStatus: 'attending',
        additionalGuestsCount: 0,
        householdNote: '',
        attendees: [
          { guestId: G1_ID, attendanceStatus: 'attending', dietaryNotes: 'No shellfish' },
          { guestId: G2_ID, attendanceStatus: 'declined', dietaryNotes: '' },
        ],
        answers: [],
      },
    });

    // Click Update Response -> decline Ana too -> overallStatus becomes 'declined'
    await user.click(screen.getByTestId('public-rsvp-edit-button'));
    await user.click(screen.getByTestId(`rb-rsvp-guest-declined-${G1_ID}`));
    expect(screen.getByTestId('rb-rsvp-live-capacity')).toHaveTextContent(
      '0 of 2 Guests Attending',
    );
    await user.click(screen.getByTestId('rsvp-submit-button'));

    expect(await screen.findByTestId('public-rsvp-confirmed-summary')).toHaveTextContent(
      'Regretfully Declined',
    );
    expect(rpcMock).toHaveBeenLastCalledWith('submit_household_rsvp', {
      p_token: SECRET_TOKEN,
      p_payload: {
        overallStatus: 'declined',
        additionalGuestsCount: 0,
        householdNote: '',
        attendees: [
          { guestId: G1_ID, attendanceStatus: 'declined', dietaryNotes: '' },
          { guestId: G2_ID, attendanceStatus: 'declined', dietaryNotes: '' },
        ],
        answers: [],
      },
    });
  });
});
