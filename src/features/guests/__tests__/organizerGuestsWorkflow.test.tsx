import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as organizerGuestsApi from '@/features/guests/api/organizerGuestsApi';
import { getSavedInvitationLinksStorageKey } from '@/features/guests/utils/savedInvitationLinkStorage';
import { WeddingGuestDirectoryManager } from '@/features/guests/components/WeddingGuestDirectoryManager';
import type {
  SafeInvitationRow,
  WeddingGuestDirectory,
} from '@/features/guests/schemas/guestSchemas';
import type { Tables } from '@/types/database.types';

const TEST_USER_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_ADMIN_USER_ID = '99999999-9999-4999-8999-999999999999';
const TEST_WORKSPACE_ID = '22222222-2222-4222-8222-222222222222';
const TEST_WEDDING: Tables<'weddings'> = {
  id: '33333333-3333-4333-8333-333333333333',
  workspace_id: TEST_WORKSPACE_ID,
  title: 'Clara & Mateo Celebration',
  partner_one_name: 'Clara',
  partner_two_name: 'Mateo',
  slug: 'clara-mateo-2027',
  event_date: '2027-06-12',
  venue_name: 'Glass Conservatory',
  venue_location: 'Manila',
  status: 'published',
  archived_at: null,
  duplicated_from_wedding_id: null,
  created_by: TEST_USER_ID,
  created_at: '2026-11-19T14:00:00.000Z',
  updated_at: '2026-11-19T14:00:00.000Z',
};

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('WeddingGuestDirectoryManager — Households, CSV Import, QR Issuance & RBAC (P6-AC07..09, P6-AC12)', () => {
  it('supports CSV preview & atomic import, shared Vault 256-bit link + vector <QRCodeSVG /> issuance across admins, two-step rotation/revocation, and cleanup', async () => {
    const user = userEvent.setup();

    let state: WeddingGuestDirectory = {
      households: [],
      totalHouseholds: 0,
      totalGuests: 0,
      totalCapacity: 0,
      activeLinksCount: 0,
      sharedLinksCount: 0,
    };

    const groupId = '44444444-4444-4444-8444-444444444444';
    const invId = '55555555-5555-4555-8555-555555555555';
    const invId2 = '55555555-5555-4555-8555-555555555556';
    const issuedRawToken = 'OneTimeIssued256BitBase64UrlToken_012345678';
    const rotatedRawToken = 'RotatedShared256BitBase64UrlToken_01234567';
    let currentTokenInVault: string | null = null;

    vi.spyOn(organizerGuestsApi, 'fetchWeddingGuestDirectory').mockImplementation(
      async () => state,
    );

    vi.spyOn(organizerGuestsApi, 'importOrganizerWeddingGuests').mockImplementation(async () => {
      state = {
        households: [
          {
            group: {
              id: groupId,
              wedding_id: TEST_WEDDING.id,
              workspace_id: TEST_WORKSPACE_ID,
              display_name: 'The Rivera Family',
              max_attendees: 4,
              notes: 'Bride college table',
              sort_order: 0,
              created_by: TEST_USER_ID,
              created_at: '2026-11-19T15:00:00.000Z',
              updated_at: '2026-11-19T15:00:00.000Z',
            },
            guests: [
              {
                id: '66666666-6666-4666-8666-666666666666',
                group_id: groupId,
                wedding_id: TEST_WEDDING.id,
                workspace_id: TEST_WORKSPACE_ID,
                first_name: 'Elena',
                last_name: 'Rivera',
                email: 'elena@example.com',
                phone: '+63 917 555 0101',
                side: 'partner_one',
                is_child: false,
                dietary_notes: 'Vegetarian',
                sort_order: 0,
                created_at: '2026-11-19T15:00:00.000Z',
                updated_at: '2026-11-19T15:00:00.000Z',
              },
            ],
            activeInvitation: null,
            revokedCount: 0,
            hasStoredToken: false,
            activeInvitationIssuerName: null,
          },
        ],
        totalHouseholds: 1,
        totalGuests: 1,
        totalCapacity: 4,
        activeLinksCount: 0,
        sharedLinksCount: 0,
      };
      return {
        importedGroupCount: 1,
        importedGuestCount: 1,
        skippedGroupCount: 0,
        skippedGuestCount: 0,
      };
    });

    let issueCount = 0;
    vi.spyOn(organizerGuestsApi, 'issueOrganizerHouseholdInvitation').mockImplementation(
      async () => {
        issueCount += 1;
        const isFirst = issueCount === 1;
        const nextInvId = isFirst ? invId : invId2;
        const nextToken = isFirst ? issuedRawToken : rotatedRawToken;
        currentTokenInVault = nextToken;
        const activeInvitation: SafeInvitationRow = {
          id: nextInvId,
          group_id: groupId,
          wedding_id: TEST_WEDDING.id,
          workspace_id: TEST_WORKSPACE_ID,
          status: 'active',
          delivery_status: 'not_shared',
          expires_at: null,
          revoked_at: null,
          issued_by: isFirst ? TEST_USER_ID : OTHER_ADMIN_USER_ID,
          created_at: '2026-11-19T15:05:00.000Z',
          updated_at: '2026-11-19T15:05:00.000Z',
        };
        state = {
          ...state,
          activeLinksCount: 1,
          households: state.households.map((item) => ({
            ...item,
            activeInvitation,
            revokedCount: isFirst ? 0 : 1,
            hasStoredToken: true,
            activeInvitationIssuerName: isFirst ? 'Lovely Jean' : 'Louise Jelly',
          })),
        };
        return {
          rawToken: nextToken,
          invitation: activeInvitation,
        };
      },
    );

    const revealSpy = vi
      .spyOn(organizerGuestsApi, 'revealOrganizerHouseholdInvitationToken')
      .mockImplementation(async ({ invitationId }) => ({
        invitationId,
        rawToken: currentTokenInVault,
      }));

    vi.spyOn(organizerGuestsApi, 'revokeOrganizerHouseholdInvitation').mockImplementation(
      async ({ invitationId }) => {
        currentTokenInVault = null;
        const revoked: SafeInvitationRow = {
          id: invitationId,
          group_id: groupId,
          wedding_id: TEST_WEDDING.id,
          workspace_id: TEST_WORKSPACE_ID,
          status: 'revoked',
          delivery_status: 'not_shared',
          expires_at: null,
          revoked_at: '2026-11-19T15:10:00.000Z',
          issued_by: TEST_USER_ID,
          created_at: '2026-11-19T15:05:00.000Z',
          updated_at: '2026-11-19T15:10:00.000Z',
        };
        state = {
          ...state,
          activeLinksCount: 0,
          households: state.households.map((item) => ({
            ...item,
            activeInvitation: null,
            revokedCount: item.revokedCount + 1,
            hasStoredToken: false,
            activeInvitationIssuerName: null,
          })),
        };
        return revoked;
      },
    );

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { unmount } = render(
      <QueryClientProvider client={queryClient}>
        <WeddingGuestDirectoryManager
          userId={TEST_USER_ID}
          workspaceId={TEST_WORKSPACE_ID}
          callerRole="editor"
          wedding={TEST_WEDDING}
        />
      </QueryClientProvider>,
    );

    expect(await screen.findByTestId('guests-empty-state')).toBeInTheDocument();

    // Open CSV bulk import, load sample rows, and commit atomic import
    await user.click(screen.getByTestId('toggle-csv-import-button'));
    await user.click(screen.getByTestId('csv-load-sample-inline-button'));
    expect(await screen.findByTestId('csv-validation-ready')).toBeInTheDocument();
    await user.click(screen.getByTestId('csv-commit-import-button'));

    const householdCard = await screen.findByTestId(`household-card-${groupId}`);
    expect(householdCard).toBeInTheDocument();
    expect(screen.getByTestId('metric-total-households')).toHaveTextContent('1');
    expect(screen.getByTestId('metric-total-capacity')).toHaveTextContent('4');

    // Issue 256-bit link & vector QR code -> rendered directly after this household card, NOT written to localStorage
    await user.click(screen.getByTestId(`issue-invitation-${groupId}`));
    const qrCard = await screen.findByTestId('issued-invitation-qr-card');
    expect(qrCard).toBeInTheDocument();
    expect(qrCard).toHaveTextContent('Shared Link & QR Issued');
    expect(householdCard.nextElementSibling).toBe(qrCard);
    expect(screen.getByTestId(`saved-invitation-bar-${groupId}`)).toBeInTheDocument();
    expect(screen.getByTestId(`invitation-controls-${groupId}`)).toHaveTextContent(
      'Issued by Lovely Jean',
    );
    expect(
      window.localStorage.getItem(
        getSavedInvitationLinksStorageKey(TEST_USER_ID, TEST_WORKSPACE_ID, TEST_WEDDING.id),
      ),
    ).toBeNull();

    const urlInput = screen.getByTestId('issued-invitation-url-input') as HTMLInputElement;
    expect(urlInput.value).toContain(`/i/${issuedRawToken}`);

    const qrWrapper = screen.getByTestId('issued-invitation-qr-svg');
    expect(qrWrapper.querySelector('svg')).not.toBeNull();

    // Dismiss QR card -> shared-link bar stays visible on the household card
    await user.click(screen.getByTestId('dismiss-issued-qr-button'));
    expect(screen.queryByTestId('issued-invitation-qr-card')).not.toBeInTheDocument();
    expect(screen.getByTestId(`saved-invitation-bar-${groupId}`)).toBeInTheDocument();

    // Different admin mounts directory on another device -> reveals exact same Vault link & QR
    unmount();
    const freshQueryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={freshQueryClient}>
        <WeddingGuestDirectoryManager
          userId={OTHER_ADMIN_USER_ID}
          workspaceId={TEST_WORKSPACE_ID}
          callerRole="admin"
          wedding={TEST_WEDDING}
        />
      </QueryClientProvider>,
    );

    expect(await screen.findByTestId(`saved-invitation-bar-${groupId}`)).toBeInTheDocument();
    await user.click(screen.getByTestId(`toggle-saved-qr-${groupId}`));
    expect(revealSpy).toHaveBeenCalledWith({
      workspaceId: TEST_WORKSPACE_ID,
      weddingId: TEST_WEDDING.id,
      invitationId: invId,
    });
    const reopenedQrCard = await screen.findByTestId('issued-invitation-qr-card');
    expect(reopenedQrCard).toHaveTextContent('Active Shared Link');
    expect((screen.getByTestId('issued-invitation-url-input') as HTMLInputElement).value).toContain(
      `/i/${issuedRawToken}`,
    );

    // Rotate link requires two-step confirmation -> rotates to new shared token
    await user.click(screen.getByTestId(`issue-invitation-${groupId}`));
    expect(screen.getByTestId(`rotate-warning-${groupId}`)).toBeInTheDocument();
    await user.click(screen.getByTestId(`confirm-rotate-invitation-${groupId}`));
    expect(await screen.findByTestId(`invitation-controls-${groupId}`)).toHaveTextContent(
      'Issued by Louise Jelly',
    );
    expect((screen.getByTestId('issued-invitation-url-input') as HTMLInputElement).value).toContain(
      `/i/${rotatedRawToken}`,
    );

    // Revoke link requires two-step confirmation -> hides QR card, removes shared-link bar, marks No Active Link
    await user.click(screen.getByTestId(`revoke-invitation-${groupId}`));
    expect(screen.getByTestId(`revoke-warning-${groupId}`)).toBeInTheDocument();
    await user.click(screen.getByTestId(`confirm-revoke-invitation-${groupId}`));
    expect(await screen.findByTestId(`inv-status-${groupId}`)).toHaveTextContent('No Active Link');
    expect(screen.queryByTestId('issued-invitation-qr-card')).not.toBeInTheDocument();
    expect(screen.queryByTestId(`saved-invitation-bar-${groupId}`)).not.toBeInTheDocument();
    expect(
      window.localStorage.getItem(
        getSavedInvitationLinksStorageKey(OTHER_ADMIN_USER_ID, TEST_WORKSPACE_ID, TEST_WEDDING.id),
      ),
    ).toBeNull();
  });

  it('handles legacy unsynced links, auto-syncs localStorage tokens with hash verification, and hides link actions from viewers', async () => {
    const groupSyncedId = 'aaaaaaaa-1111-4111-8111-111111111111';
    const invLegacySyncId = 'bbbbbbbb-2222-4222-8222-222222222222';
    const groupRemoteLegacyId = 'cccccccc-3333-4333-8333-333333333333';
    const invRemoteLegacyId = 'dddddddd-4444-4444-8444-444444444444';
    const legacyToken = 'LegacyBrowserToken_0123456789abcdefghijkl';

    window.localStorage.setItem(
      getSavedInvitationLinksStorageKey(TEST_USER_ID, TEST_WORKSPACE_ID, TEST_WEDDING.id),
      JSON.stringify({ [invLegacySyncId]: legacyToken }),
    );

    let syncedToVault = false;
    vi.spyOn(organizerGuestsApi, 'fetchWeddingGuestDirectory').mockImplementation(async () => ({
      households: [
        {
          group: {
            id: groupSyncedId,
            wedding_id: TEST_WEDDING.id,
            workspace_id: TEST_WORKSPACE_ID,
            display_name: 'Leilani Maureal Family',
            max_attendees: 4,
            notes: '',
            sort_order: 0,
            created_by: TEST_USER_ID,
            created_at: '2026-11-19T15:00:00.000Z',
            updated_at: '2026-11-19T15:00:00.000Z',
          },
          guests: [],
          activeInvitation: {
            id: invLegacySyncId,
            group_id: groupSyncedId,
            wedding_id: TEST_WEDDING.id,
            workspace_id: TEST_WORKSPACE_ID,
            status: 'active',
            delivery_status: 'shared',
            expires_at: null,
            revoked_at: null,
            issued_by: TEST_USER_ID,
            created_at: '2026-11-19T15:05:00.000Z',
            updated_at: '2026-11-19T15:05:00.000Z',
          },
          revokedCount: 0,
          hasStoredToken: syncedToVault,
          activeInvitationIssuerName: 'Louise Jelly',
        },
        {
          group: {
            id: groupRemoteLegacyId,
            wedding_id: TEST_WEDDING.id,
            workspace_id: TEST_WORKSPACE_ID,
            display_name: 'Sola Family',
            max_attendees: 2,
            notes: '',
            sort_order: 1,
            created_by: OTHER_ADMIN_USER_ID,
            created_at: '2026-11-19T15:00:00.000Z',
            updated_at: '2026-11-19T15:00:00.000Z',
          },
          guests: [],
          activeInvitation: {
            id: invRemoteLegacyId,
            group_id: groupRemoteLegacyId,
            wedding_id: TEST_WEDDING.id,
            workspace_id: TEST_WORKSPACE_ID,
            status: 'active',
            delivery_status: 'not_shared',
            expires_at: null,
            revoked_at: null,
            issued_by: OTHER_ADMIN_USER_ID,
            created_at: '2026-11-19T15:05:00.000Z',
            updated_at: '2026-11-19T15:05:00.000Z',
          },
          revokedCount: 0,
          hasStoredToken: false,
          activeInvitationIssuerName: 'Lovely Jean',
        },
      ],
      totalHouseholds: 2,
      totalGuests: 0,
      totalCapacity: 6,
      activeLinksCount: 2,
      sharedLinksCount: 1,
    }));

    const syncSpy = vi
      .spyOn(organizerGuestsApi, 'syncOrganizerHouseholdInvitationToken')
      .mockImplementation(async () => {
        syncedToVault = true;
        return { synced: true, alreadyStored: false };
      });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { unmount } = render(
      <QueryClientProvider client={queryClient}>
        <WeddingGuestDirectoryManager
          userId={TEST_USER_ID}
          workspaceId={TEST_WORKSPACE_ID}
          callerRole="admin"
          wedding={TEST_WEDDING}
        />
      </QueryClientProvider>,
    );

    // Legacy link missing Vault & localStorage shows clear issuer notice without Copy Link
    const legacyBar = await screen.findByTestId(`legacy-invitation-bar-${groupRemoteLegacyId}`);
    expect(legacyBar).toHaveTextContent('Issued by Lovely Jean before shared sync');
    expect(screen.queryByTestId(`copy-saved-link-${groupRemoteLegacyId}`)).not.toBeInTheDocument();

    // Legacy link present in localStorage auto-syncs to Vault and clears localStorage
    expect(await screen.findByTestId(`saved-invitation-bar-${groupSyncedId}`)).toBeInTheDocument();
    await vi.waitFor(() => {
      expect(syncSpy).toHaveBeenCalledWith({
        workspaceId: TEST_WORKSPACE_ID,
        weddingId: TEST_WEDDING.id,
        invitationId: invLegacySyncId,
        rawToken: legacyToken,
      });
      expect(
        window.localStorage.getItem(
          getSavedInvitationLinksStorageKey(TEST_USER_ID, TEST_WORKSPACE_ID, TEST_WEDDING.id),
        ),
      ).toBeNull();
    });

    // Viewer sees issuer attribution but no link actions or bars
    unmount();
    const viewerQueryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={viewerQueryClient}>
        <WeddingGuestDirectoryManager
          userId={OTHER_ADMIN_USER_ID}
          workspaceId={TEST_WORKSPACE_ID}
          callerRole="viewer"
          wedding={TEST_WEDDING}
        />
      </QueryClientProvider>,
    );

    expect(await screen.findByTestId(`invitation-controls-${groupSyncedId}`)).toHaveTextContent(
      'Issued by Louise Jelly',
    );
    expect(screen.queryByTestId(`saved-invitation-bar-${groupSyncedId}`)).not.toBeInTheDocument();
    expect(
      screen.queryByTestId(`legacy-invitation-bar-${groupRemoteLegacyId}`),
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId(`issue-invitation-${groupSyncedId}`)).not.toBeInTheDocument();
    expect(screen.queryByTestId(`revoke-invitation-${groupSyncedId}`)).not.toBeInTheDocument();
  });

  it('enforces strict read-only UX when callerRole is viewer', async () => {
    vi.spyOn(organizerGuestsApi, 'fetchWeddingGuestDirectory').mockResolvedValue({
      households: [],
      totalHouseholds: 0,
      totalGuests: 0,
      totalCapacity: 0,
      activeLinksCount: 0,
      sharedLinksCount: 0,
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <WeddingGuestDirectoryManager
          userId={TEST_USER_ID}
          workspaceId={TEST_WORKSPACE_ID}
          callerRole="viewer"
          wedding={TEST_WEDDING}
        />
      </QueryClientProvider>,
    );

    expect(await screen.findByTestId('guests-viewer-readonly-banner')).toBeInTheDocument();
    expect(screen.queryByTestId('open-create-household-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('toggle-csv-import-button')).not.toBeInTheDocument();
  });

  it('detects duplicate households on CSV re-import, blocks all-duplicate imports, and skips partial duplicates', async () => {
    const user = userEvent.setup();
    const existingGroupId = '77777777-7777-4777-8777-777777777777';

    vi.spyOn(organizerGuestsApi, 'fetchWeddingGuestDirectory').mockResolvedValue({
      households: [
        {
          group: {
            id: existingGroupId,
            wedding_id: TEST_WEDDING.id,
            workspace_id: TEST_WORKSPACE_ID,
            display_name: 'The Rivera Family',
            max_attendees: 4,
            notes: '',
            sort_order: 0,
            created_by: TEST_USER_ID,
            created_at: '2026-11-19T15:00:00.000Z',
            updated_at: '2026-11-19T15:00:00.000Z',
          },
          guests: [],
          activeInvitation: null,
          revokedCount: 0,
          hasStoredToken: false,
          activeInvitationIssuerName: null,
        },
      ],
      totalHouseholds: 1,
      totalGuests: 0,
      totalCapacity: 4,
      activeLinksCount: 0,
      sharedLinksCount: 0,
    });

    const importSpy = vi
      .spyOn(organizerGuestsApi, 'importOrganizerWeddingGuests')
      .mockResolvedValue({
        importedGroupCount: 1,
        importedGuestCount: 2,
        skippedGroupCount: 1,
        skippedGuestCount: 3,
      });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <WeddingGuestDirectoryManager
          userId={TEST_USER_ID}
          workspaceId={TEST_WORKSPACE_ID}
          callerRole="owner"
          wedding={TEST_WEDDING}
        />
      </QueryClientProvider>,
    );

    expect(await screen.findByTestId(`household-card-${existingGroupId}`)).toBeInTheDocument();
    await user.click(screen.getByTestId('toggle-csv-import-button'));

    // 1. All-duplicate CSV blocks import button
    const textarea = screen.getByTestId('csv-guest-textarea');
    await user.clear(textarea);
    await user.type(textarea, 'household_name,first_name\n"the rivera family",Elena');
    expect(await screen.findByTestId('csv-validation-duplicates-only')).toBeInTheDocument();
    expect(screen.getByTestId('csv-commit-import-button')).toBeDisabled();
    expect(screen.getAllByTestId('csv-duplicate-household-badge')).toHaveLength(1);

    // 2. Partial-duplicate sample CSV highlights 1 duplicate and allows importing the 1 new household
    await user.click(screen.getByTestId('csv-load-sample-inline-button'));
    expect(await screen.findByTestId('csv-validation-ready')).toHaveTextContent(
      'Ready to import 1 new household (2 guests) — skipping 1 duplicate household',
    );
    expect(screen.getByTestId('csv-commit-import-button')).toBeEnabled();
    await user.click(screen.getByTestId('csv-commit-import-button'));

    expect(importSpy).toHaveBeenCalledTimes(1);
    expect(await screen.findByTestId('guests-action-feedback')).toHaveTextContent(
      'Imported 1 household (2 guests). Skipped 1 duplicate household.',
    );
  });

  it('filters households by celebration side (Bride, Groom, Mutual, Other), combines with search, and clears filters', async () => {
    const user = userEvent.setup();

    const makeGroup = (id: string, displayName: string, sortOrder: number) => ({
      id,
      wedding_id: TEST_WEDDING.id,
      workspace_id: TEST_WORKSPACE_ID,
      display_name: displayName,
      max_attendees: 4,
      notes: '',
      sort_order: sortOrder,
      created_by: TEST_USER_ID,
      created_at: '2026-11-19T15:00:00.000Z',
      updated_at: '2026-11-19T15:00:00.000Z',
    });

    const makeGuest = (
      id: string,
      groupId: string,
      firstName: string,
      lastName: string,
      side: 'partner_one' | 'partner_two' | 'mutual' | 'other',
    ) => ({
      id,
      group_id: groupId,
      wedding_id: TEST_WEDDING.id,
      workspace_id: TEST_WORKSPACE_ID,
      first_name: firstName,
      last_name: lastName,
      email: '',
      phone: '',
      side,
      is_child: false,
      dietary_notes: '',
      sort_order: 0,
      created_at: '2026-11-19T15:00:00.000Z',
      updated_at: '2026-11-19T15:00:00.000Z',
    });

    const brideGroupId = '44444444-4444-4444-8444-444444444101';
    const groomGroupId = '44444444-4444-4444-8444-444444444102';
    const mutualGroupId = '44444444-4444-4444-8444-444444444103';
    const mixedGroupId = '44444444-4444-4444-8444-444444444104';

    const directory: WeddingGuestDirectory = {
      households: [
        {
          group: makeGroup(brideGroupId, 'Rivera Family', 0),
          guests: [
            makeGuest(
              '66666666-6666-4666-8666-666666666101',
              brideGroupId,
              'Elena',
              'Rivera',
              'partner_one',
            ),
          ],
          activeInvitation: null,
          revokedCount: 0,
          hasStoredToken: false,
          activeInvitationIssuerName: null,
        },
        {
          group: makeGroup(groomGroupId, 'Santos Family', 1),
          guests: [
            makeGuest(
              '66666666-6666-4666-8666-666666666102',
              groomGroupId,
              'Mateo',
              'Santos',
              'partner_two',
            ),
          ],
          activeInvitation: null,
          revokedCount: 0,
          hasStoredToken: false,
          activeInvitationIssuerName: null,
        },
        {
          group: makeGroup(mutualGroupId, 'College Friends', 2),
          guests: [
            makeGuest(
              '66666666-6666-4666-8666-666666666103',
              mutualGroupId,
              'Sam',
              'Lee',
              'mutual',
            ),
          ],
          activeInvitation: null,
          revokedCount: 0,
          hasStoredToken: false,
          activeInvitationIssuerName: null,
        },
        {
          group: makeGroup(mixedGroupId, 'Cruz-Diaz Household', 3),
          guests: [
            makeGuest(
              '66666666-6666-4666-8666-666666666104',
              mixedGroupId,
              'Ana',
              'Cruz',
              'partner_one',
            ),
            makeGuest(
              '66666666-6666-4666-8666-666666666105',
              mixedGroupId,
              'Leo',
              'Diaz',
              'partner_two',
            ),
          ],
          activeInvitation: null,
          revokedCount: 0,
          hasStoredToken: false,
          activeInvitationIssuerName: null,
        },
      ],
      totalHouseholds: 4,
      totalGuests: 5,
      totalCapacity: 16,
      activeLinksCount: 0,
      sharedLinksCount: 0,
    };

    vi.spyOn(organizerGuestsApi, 'fetchWeddingGuestDirectory').mockResolvedValue(directory);

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <WeddingGuestDirectoryManager
          userId={TEST_USER_ID}
          workspaceId={TEST_WORKSPACE_ID}
          callerRole="owner"
          wedding={TEST_WEDDING}
        />
      </QueryClientProvider>,
    );

    expect(await screen.findByTestId(`household-card-${brideGroupId}`)).toBeInTheDocument();
    expect(screen.getByTestId(`household-card-${groomGroupId}`)).toBeInTheDocument();
    expect(screen.getByTestId(`household-card-${mutualGroupId}`)).toBeInTheDocument();
    expect(screen.getByTestId(`household-card-${mixedGroupId}`)).toBeInTheDocument();

    // Bride's Side (partner_one) shows Rivera + mixed Cruz-Diaz
    await user.click(screen.getByTestId('guests-side-filter-partner_one'));
    expect(screen.getByTestId('guests-side-filter-partner_one')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByTestId(`household-card-${brideGroupId}`)).toBeInTheDocument();
    expect(screen.getByTestId(`household-card-${mixedGroupId}`)).toBeInTheDocument();
    expect(screen.queryByTestId(`household-card-${groomGroupId}`)).not.toBeInTheDocument();
    expect(screen.queryByTestId(`household-card-${mutualGroupId}`)).not.toBeInTheDocument();
    expect(screen.getByTestId('guests-filtered-count')).toHaveTextContent(
      'Showing 2 of 4 households',
    );

    // Combine side filter with search
    await user.type(screen.getByTestId('guests-search-input'), 'Cruz');
    expect(screen.getByTestId(`household-card-${mixedGroupId}`)).toBeInTheDocument();
    expect(screen.queryByTestId(`household-card-${brideGroupId}`)).not.toBeInTheDocument();
    expect(screen.getByTestId('guests-filtered-count')).toHaveTextContent(
      'Showing 1 of 4 households',
    );

    // Groom's Side (partner_two) + clearing search shows Santos + mixed
    await user.clear(screen.getByTestId('guests-search-input'));
    await user.click(screen.getByTestId('guests-side-filter-partner_two'));
    expect(screen.getByTestId(`household-card-${groomGroupId}`)).toBeInTheDocument();
    expect(screen.getByTestId(`household-card-${mixedGroupId}`)).toBeInTheDocument();
    expect(screen.queryByTestId(`household-card-${brideGroupId}`)).not.toBeInTheDocument();

    // Mutual shows only College Friends
    await user.click(screen.getByTestId('guests-side-filter-mutual'));
    expect(screen.getByTestId(`household-card-${mutualGroupId}`)).toBeInTheDocument();
    expect(screen.queryByTestId(`household-card-${mixedGroupId}`)).not.toBeInTheDocument();

    // Other / VIP shows empty state with Clear Filters button
    await user.click(screen.getByTestId('guests-side-filter-other'));
    expect(screen.getByTestId('guests-empty-state')).toBeInTheDocument();
    await user.click(screen.getByTestId('guests-clear-filters-button'));
    expect(screen.getByTestId(`household-card-${brideGroupId}`)).toBeInTheDocument();
    expect(screen.getByTestId(`household-card-${groomGroupId}`)).toBeInTheDocument();
    expect(screen.getByTestId(`household-card-${mutualGroupId}`)).toBeInTheDocument();
    expect(screen.getByTestId(`household-card-${mixedGroupId}`)).toBeInTheDocument();
    expect(screen.queryByTestId('guests-filtered-count')).not.toBeInTheDocument();
  });
});
