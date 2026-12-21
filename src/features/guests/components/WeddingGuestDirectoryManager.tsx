import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  KeyRound,
  Link2,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  RotateCw,
  Search,
  ShieldBan,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { type JSX, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { translateGuestError } from '@/features/guests/api/guestErrors';
import {
  createGuestMember,
  createHouseholdGroup,
  deleteGuestMember,
  deleteHouseholdGroup,
  fetchWeddingGuestDirectory,
  importOrganizerWeddingGuests,
  issueOrganizerHouseholdInvitation,
  revealOrganizerHouseholdInvitationToken,
  revokeOrganizerHouseholdInvitation,
  syncOrganizerHouseholdInvitationToken,
  updateGuestMember,
  updateHouseholdGroup,
  updateOrganizerHouseholdInvitation,
} from '@/features/guests/api/organizerGuestsApi';
import { CsvGuestImportCard } from '@/features/guests/components/CsvGuestImportCard';
import { GuestMemberEditorPanel } from '@/features/guests/components/GuestMemberEditorPanel';
import { HouseholdEditorPanel } from '@/features/guests/components/HouseholdEditorPanel';
import { IssuedInvitationQrCard } from '@/features/guests/components/IssuedInvitationQrCard';
import { guestQueryKeys } from '@/features/guests/queryKeys';
import {
  GUEST_SIDE_LABELS,
  GUEST_SIDE_OPTIONS,
  type GuestMemberFormValues,
  type GuestRow,
  type GuestSide,
  type HouseholdFormValues,
  type HouseholdWithDetails,
  type ImportedHouseholdPayload,
  INVITATION_DELIVERY_LABELS,
} from '@/features/guests/schemas/guestSchemas';
import { buildGuestDirectoryCsv } from '@/features/guests/utils/guestDirectoryCsvExport';
import {
  pruneSavedInvitationTokens,
  readSavedInvitationTokens,
  removeSavedInvitationToken,
} from '@/features/guests/utils/savedInvitationLinkStorage';
import type { WorkspaceRole } from '@/features/workspace/schemas/workspaceSchemas';
import { buildPublicInvitationPath } from '@/lib/constants/routes';
import type { TypedSupabaseClient } from '@/lib/supabase/publicClient';
import { buildSafeCsvFilename, downloadCsvFile } from '@/lib/utilities/csvExport';
import type { Tables } from '@/types/database.types';

export interface WeddingGuestDirectoryManagerProps {
  readonly userId: string;
  readonly workspaceId: string;
  readonly callerRole: WorkspaceRole;
  readonly wedding: Tables<'weddings'>;
  readonly client?: TypedSupabaseClient | null;
}

type GuestSideFilter = 'all' | GuestSide;

interface OneTimeQrState {
  readonly invitationId: string;
  readonly groupId: string;
  readonly householdName: string;
  readonly rawToken: string;
  readonly expiresAt: string | null;
  readonly isSyncedToWorkspace: boolean;
  readonly isReopened?: boolean | undefined;
}

function canEditGuests(role: WorkspaceRole): boolean {
  return role === 'owner' || role === 'admin' || role === 'editor';
}

function formatDateInputValue(isoInstant: string | null): string {
  if (!isoInstant) {
    return '';
  }
  return isoInstant.slice(0, 10);
}

function parseDateInputToFutureEndOfDayIso(dateText: string): string | null {
  const trimmed = dateText.trim();
  if (!trimmed) {
    return null;
  }
  return `${trimmed}T23:59:59.000Z`;
}

export function WeddingGuestDirectoryManager({
  userId,
  workspaceId,
  callerRole,
  wedding,
  client,
}: WeddingGuestDirectoryManagerProps): JSX.Element {
  const queryClient = useQueryClient();
  const isWritable = canEditGuests(callerRole);
  const directoryKey = guestQueryKeys.directory(userId, workspaceId, wedding.id);

  const [searchTerm, setSearchTerm] = useState('');
  const [sideFilter, setSideFilter] = useState<GuestSideFilter>('all');
  const deferredSearchTerm = useDeferredValue(searchTerm);
  const [showCreateHousehold, setShowCreateHousehold] = useState(false);
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [confirmDeleteGroupId, setConfirmDeleteGroupId] = useState<string | null>(null);
  const [addingGuestForGroupId, setAddingGuestForGroupId] = useState<string | null>(null);
  const [editingGuestId, setEditingGuestId] = useState<string | null>(null);
  const [oneTimeQrState, setOneTimeQrState] = useState<OneTimeQrState | null>(null);
  const [revealedTokensByInvitationId, setRevealedTokensByInvitationId] = useState<
    Record<string, string>
  >({});
  const [savedLinksRevision, setSavedLinksRevision] = useState(0);
  const [syncingInvitationIds, setSyncingInvitationIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const attemptedSyncIdsRef = useRef<Set<string>>(new Set());
  const [confirmRotateGroupId, setConfirmRotateGroupId] = useState<string | null>(null);
  const [confirmRevokeGroupId, setConfirmRevokeGroupId] = useState<string | null>(null);
  const [copiedInvitationId, setCopiedInvitationId] = useState<string | null>(null);
  const [expiryDraftByGroupId, setExpiryDraftByGroupId] = useState<Record<string, string>>({});
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const directoryQuery = useQuery({
    queryKey: directoryKey,
    queryFn: () =>
      fetchWeddingGuestDirectory({
        workspaceId,
        weddingId: wedding.id,
        ...(client !== undefined ? { client } : {}),
      }),
    enabled: Boolean(userId && workspaceId && wedding.id),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });

  const activeNonExpiredInvitationIds = useMemo((): ReadonlySet<string> => {
    const ids = new Set<string>();
    if (!directoryQuery.data) {
      return ids;
    }
    const refMs = directoryQuery.dataUpdatedAt;
    for (const entry of directoryQuery.data.households) {
      const inv = entry.activeInvitation;
      if (!inv) {
        continue;
      }
      const isExpired = inv.expires_at !== null && refMs > 0 && Date.parse(inv.expires_at) <= refMs;
      if (!isExpired) {
        ids.add(inv.id.toLowerCase());
      }
    }
    return ids;
  }, [directoryQuery.data, directoryQuery.dataUpdatedAt]);

  const activeRevealedTokensByInvitationId = useMemo((): Record<string, string> => {
    if (!directoryQuery.data) {
      return revealedTokensByInvitationId;
    }
    const filtered: Record<string, string> = {};
    for (const [id, token] of Object.entries(revealedTokensByInvitationId)) {
      if (activeNonExpiredInvitationIds.has(id)) {
        filtered[id] = token;
      }
    }
    return filtered;
  }, [activeNonExpiredInvitationIds, directoryQuery.data, revealedTokensByInvitationId]);

  const activeOneTimeQrState = useMemo((): OneTimeQrState | null => {
    if (!oneTimeQrState) {
      return null;
    }
    if (!directoryQuery.data) {
      return oneTimeQrState;
    }
    return activeNonExpiredInvitationIds.has(oneTimeQrState.invitationId.toLowerCase())
      ? oneTimeQrState
      : null;
  }, [activeNonExpiredInvitationIds, directoryQuery.data, oneTimeQrState]);

  const legacySavedTokensByInvitationId = useMemo((): Record<string, string> => {
    void savedLinksRevision;
    const stored = readSavedInvitationTokens(userId, workspaceId, wedding.id);
    if (!directoryQuery.data) {
      return stored;
    }
    const activeOnly: Record<string, string> = {};
    for (const [id, token] of Object.entries(stored)) {
      if (activeNonExpiredInvitationIds.has(id)) {
        activeOnly[id] = token;
      }
    }
    return activeOnly;
  }, [
    activeNonExpiredInvitationIds,
    directoryQuery.data,
    savedLinksRevision,
    userId,
    wedding.id,
    workspaceId,
  ]);

  useEffect(() => {
    if (!directoryQuery.data) {
      return;
    }
    const activeIds = new Set<string>();
    for (const entry of directoryQuery.data.households) {
      if (entry.activeInvitation) {
        activeIds.add(entry.activeInvitation.id.toLowerCase());
      }
    }
    pruneSavedInvitationTokens(userId, workspaceId, wedding.id, activeIds);

    const refMs = directoryQuery.dataUpdatedAt;
    const stored = readSavedInvitationTokens(userId, workspaceId, wedding.id);

    for (const entry of directoryQuery.data.households) {
      const inv = entry.activeInvitation;
      if (!inv) {
        continue;
      }
      const invId = inv.id.toLowerCase();
      const isExpired = inv.expires_at !== null && refMs > 0 && Date.parse(inv.expires_at) <= refMs;
      if (isExpired) {
        continue;
      }

      const legacyToken = stored[invId];
      if (!legacyToken) {
        continue;
      }

      if (entry.hasStoredToken) {
        removeSavedInvitationToken(userId, workspaceId, wedding.id, inv.id);
        Promise.resolve().then(() => {
          setSavedLinksRevision((prev) => prev + 1);
        });
        continue;
      }

      if (isWritable && !attemptedSyncIdsRef.current.has(invId)) {
        attemptedSyncIdsRef.current.add(invId);
        Promise.resolve().then(() => {
          setSyncingInvitationIds((prev) => {
            const next = new Set(prev);
            next.add(invId);
            return next;
          });
        });

        void syncOrganizerHouseholdInvitationToken({
          workspaceId,
          weddingId: wedding.id,
          invitationId: inv.id,
          rawToken: legacyToken,
          ...(client !== undefined ? { client } : {}),
        })
          .then(async (result) => {
            if (result.synced) {
              removeSavedInvitationToken(userId, workspaceId, wedding.id, inv.id);
              setSavedLinksRevision((prev) => prev + 1);
              await queryClient.invalidateQueries({ queryKey: directoryKey });
            }
          })
          .catch((err) => {
            if (translateGuestError(err).code === 'TOKEN_HASH_MISMATCH') {
              removeSavedInvitationToken(userId, workspaceId, wedding.id, inv.id);
              setSavedLinksRevision((prev) => prev + 1);
            }
          })
          .finally(() => {
            setSyncingInvitationIds((prev) => {
              if (!prev.has(invId)) {
                return prev;
              }
              const next = new Set(prev);
              next.delete(invId);
              return next;
            });
          });
      }
    }
  }, [
    client,
    directoryKey,
    directoryQuery.data,
    directoryQuery.dataUpdatedAt,
    isWritable,
    queryClient,
    userId,
    workspaceId,
    wedding.id,
  ]);

  async function invalidateDirectory(): Promise<void> {
    await queryClient.invalidateQueries({ queryKey: directoryKey });
  }

  const createGroupMutation = useMutation({
    mutationFn: (values: HouseholdFormValues) =>
      createHouseholdGroup({
        workspaceId,
        weddingId: wedding.id,
        values,
        sortOrder: directoryQuery.data?.totalHouseholds ?? 0,
        ...(client !== undefined ? { client } : {}),
      }),
    onSuccess: async (created) => {
      setShowCreateHousehold(false);
      setActionError(null);
      setActionFeedback(`Created household "${created.display_name}".`);
      await invalidateDirectory();
    },
  });

  const updateGroupMutation = useMutation({
    mutationFn: (params: { readonly groupId: string; readonly values: HouseholdFormValues }) =>
      updateHouseholdGroup({
        workspaceId,
        weddingId: wedding.id,
        groupId: params.groupId,
        values: params.values,
        ...(client !== undefined ? { client } : {}),
      }),
    onSuccess: async (updated) => {
      setEditingGroupId(null);
      setActionError(null);
      setActionFeedback(`Updated household "${updated.display_name}".`);
      await invalidateDirectory();
    },
  });

  const deleteGroupMutation = useMutation({
    mutationFn: (groupId: string) =>
      deleteHouseholdGroup({
        workspaceId,
        weddingId: wedding.id,
        groupId,
        ...(client !== undefined ? { client } : {}),
      }),
    onSuccess: async (_, deletedGroupId) => {
      setConfirmDeleteGroupId(null);
      if (oneTimeQrState?.groupId === deletedGroupId) {
        setOneTimeQrState(null);
      }
      const deletedEntry = directoryQuery.data?.households.find(
        (entry) => entry.group.id === deletedGroupId,
      );
      if (deletedEntry?.activeInvitation) {
        removeSavedInvitationToken(
          userId,
          workspaceId,
          wedding.id,
          deletedEntry.activeInvitation.id,
        );
        setSavedLinksRevision((prev) => prev + 1);
      }
      setActionError(null);
      setActionFeedback('Deleted household group and cascaded its guests and links.');
      await invalidateDirectory();
    },
    onError: (err) => {
      setActionError(translateGuestError(err).message);
    },
  });

  const createGuestMutation = useMutation({
    mutationFn: (params: {
      readonly groupId: string;
      readonly values: GuestMemberFormValues;
      readonly sortOrder: number;
    }) =>
      createGuestMember({
        workspaceId,
        weddingId: wedding.id,
        groupId: params.groupId,
        values: params.values,
        sortOrder: params.sortOrder,
        ...(client !== undefined ? { client } : {}),
      }),
    onSuccess: async (created) => {
      setAddingGuestForGroupId(null);
      setActionError(null);
      setActionFeedback(`Added ${created.first_name} ${created.last_name}`.trim() + '.');
      await invalidateDirectory();
    },
  });

  const updateGuestMutation = useMutation({
    mutationFn: (params: {
      readonly groupId: string;
      readonly guestId: string;
      readonly values: GuestMemberFormValues;
    }) =>
      updateGuestMember({
        workspaceId,
        weddingId: wedding.id,
        groupId: params.groupId,
        guestId: params.guestId,
        values: params.values,
        ...(client !== undefined ? { client } : {}),
      }),
    onSuccess: async () => {
      setEditingGuestId(null);
      setActionError(null);
      setActionFeedback('Saved guest details.');
      await invalidateDirectory();
    },
  });

  const deleteGuestMutation = useMutation({
    mutationFn: (params: { readonly groupId: string; readonly guestId: string }) =>
      deleteGuestMember({
        workspaceId,
        weddingId: wedding.id,
        groupId: params.groupId,
        guestId: params.guestId,
        ...(client !== undefined ? { client } : {}),
      }),
    onSuccess: async () => {
      setActionError(null);
      setActionFeedback('Removed guest from household.');
      await invalidateDirectory();
    },
    onError: (err) => {
      setActionError(translateGuestError(err).message);
    },
  });

  const csvImportMutation = useMutation({
    mutationFn: (households: readonly ImportedHouseholdPayload[]) =>
      importOrganizerWeddingGuests({
        workspaceId,
        weddingId: wedding.id,
        households,
        ...(client !== undefined ? { client } : {}),
      }),
    onSuccess: async (summary) => {
      setShowCsvImport(false);
      setActionError(null);
      if (summary.importedGroupCount === 0 && summary.skippedGroupCount > 0) {
        setActionFeedback(
          `No new households imported — skipped ${summary.skippedGroupCount} duplicate ${summary.skippedGroupCount === 1 ? 'household' : 'households'} already in this wedding.`,
        );
      } else if (summary.skippedGroupCount > 0) {
        setActionFeedback(
          `Imported ${summary.importedGroupCount} ${summary.importedGroupCount === 1 ? 'household' : 'households'} (${summary.importedGuestCount} ${summary.importedGuestCount === 1 ? 'guest' : 'guests'}). Skipped ${summary.skippedGroupCount} duplicate ${summary.skippedGroupCount === 1 ? 'household' : 'households'}.`,
        );
      } else {
        setActionFeedback(
          `Imported ${summary.importedGroupCount} ${summary.importedGroupCount === 1 ? 'household' : 'households'} (${summary.importedGuestCount} ${summary.importedGuestCount === 1 ? 'guest' : 'guests'}).`,
        );
      }
      await invalidateDirectory();
    },
  });

  const issueTokenMutation = useMutation({
    mutationFn: (params: {
      readonly groupId: string;
      readonly householdName: string;
      readonly expiresAt: string | null;
    }) =>
      issueOrganizerHouseholdInvitation({
        workspaceId,
        weddingId: wedding.id,
        groupId: params.groupId,
        expiresAt: params.expiresAt,
        ...(client !== undefined ? { client } : {}),
      }),
    onSuccess: async (issued, variables) => {
      const previousInvitationId = directoryQuery.data?.households.find(
        (entry) => entry.group.id === variables.groupId,
      )?.activeInvitation?.id;
      const newInvId = issued.invitation.id.toLowerCase();
      if (previousInvitationId && previousInvitationId !== issued.invitation.id) {
        removeSavedInvitationToken(userId, workspaceId, wedding.id, previousInvitationId);
        setSavedLinksRevision((prev) => prev + 1);
      }
      setRevealedTokensByInvitationId((prev) => {
        const next: Record<string, string> = {};
        const prevNormalized = previousInvitationId?.toLowerCase();
        for (const [id, token] of Object.entries(prev)) {
          if (id !== prevNormalized) {
            next[id] = token;
          }
        }
        next[newInvId] = issued.rawToken;
        return next;
      });
      setConfirmRotateGroupId(null);
      setConfirmRevokeGroupId(null);
      setOneTimeQrState({
        invitationId: issued.invitation.id,
        groupId: variables.groupId,
        householdName: variables.householdName,
        rawToken: issued.rawToken,
        expiresAt: issued.invitation.expires_at,
        isSyncedToWorkspace: true,
        isReopened: false,
      });
      setActionError(null);
      setActionFeedback(
        `Issued a shared 256-bit invitation link & QR code for "${variables.householdName}".`,
      );
      await invalidateDirectory();
    },
    onError: (err) => {
      setConfirmRotateGroupId(null);
      setActionError(translateGuestError(err).message);
    },
  });

  const revealTokenMutation = useMutation({
    mutationFn: (params: { readonly invitationId: string }) =>
      revealOrganizerHouseholdInvitationToken({
        workspaceId,
        weddingId: wedding.id,
        invitationId: params.invitationId,
        ...(client !== undefined ? { client } : {}),
      }),
    onError: (err) => {
      setActionError(translateGuestError(err).message);
    },
  });

  const revokeTokenMutation = useMutation({
    mutationFn: (params: { readonly groupId: string; readonly invitationId: string }) =>
      revokeOrganizerHouseholdInvitation({
        workspaceId,
        weddingId: wedding.id,
        invitationId: params.invitationId,
        ...(client !== undefined ? { client } : {}),
      }),
    onSuccess: async (_, variables) => {
      setConfirmRevokeGroupId(null);
      if (oneTimeQrState?.groupId === variables.groupId) {
        setOneTimeQrState(null);
      }
      const revokedNormalized = variables.invitationId.toLowerCase();
      setRevealedTokensByInvitationId((prev) => {
        if (!(revokedNormalized in prev)) {
          return prev;
        }
        const next: Record<string, string> = {};
        for (const [id, token] of Object.entries(prev)) {
          if (id !== revokedNormalized) {
            next[id] = token;
          }
        }
        return next;
      });
      removeSavedInvitationToken(userId, workspaceId, wedding.id, variables.invitationId);
      setSavedLinksRevision((prev) => prev + 1);
      setActionError(null);
      setActionFeedback('Revoked household invitation link immediately.');
      await invalidateDirectory();
    },
    onError: (err) => {
      setConfirmRevokeGroupId(null);
      setActionError(translateGuestError(err).message);
    },
  });

  const updateInvitationMetaMutation = useMutation({
    mutationFn: (params: {
      readonly invitationId: string;
      readonly deliveryStatus: 'not_shared' | 'shared';
      readonly expiresAt: string | null;
    }) =>
      updateOrganizerHouseholdInvitation({
        workspaceId,
        weddingId: wedding.id,
        invitationId: params.invitationId,
        deliveryStatus: params.deliveryStatus,
        expiresAt: params.expiresAt,
        ...(client !== undefined ? { client } : {}),
      }),
    onSuccess: async () => {
      setActionError(null);
      setActionFeedback('Updated household invitation settings.');
      await invalidateDirectory();
    },
    onError: (err) => {
      setActionError(translateGuestError(err).message);
    },
  });

  const filteredHouseholds = useMemo((): readonly HouseholdWithDetails[] => {
    const all = directoryQuery.data?.households ?? [];
    const normalizedQuery = deferredSearchTerm.trim().toLowerCase();

    return all.filter((entry) => {
      if (sideFilter !== 'all' && !entry.guests.some((guest) => guest.side === sideFilter)) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      if (entry.group.display_name.toLowerCase().includes(normalizedQuery)) {
        return true;
      }
      return entry.guests.some((guest) =>
        `${guest.first_name} ${guest.last_name}`.toLowerCase().includes(normalizedQuery),
      );
    });
  }, [directoryQuery.data?.households, deferredSearchTerm, sideFilter]);

  if (directoryQuery.isPending) {
    return (
      <Card data-testid="guests-directory-loading">
        <CardContent className="text-muted-foreground py-10 text-center text-sm">
          Loading household &amp; guest directory…
        </CardContent>
      </Card>
    );
  }

  if (directoryQuery.isError) {
    return (
      <Card role="alert" data-testid="guests-directory-error">
        <CardHeader>
          <CardTitle>Unable to Load Guest Directory</CardTitle>
          <CardDescription>{translateGuestError(directoryQuery.error).message}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void directoryQuery.refetch()}
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const directory = directoryQuery.data;
  const referenceTimestampMs = directoryQuery.dataUpdatedAt;
  const hasActiveFilters = sideFilter !== 'all' || searchTerm.trim() !== '';

  const handleExportDirectoryCsv = (): void => {
    const csv = buildGuestDirectoryCsv(directory, referenceTimestampMs);
    const filename = buildSafeCsvFilename(wedding.slug, 'guest-directory');
    downloadCsvFile(filename, csv);
    setActionError(null);
    setActionFeedback(`Exported ${filename} with formula-safe escaping.`);
  };

  async function resolveRawTokenForInvitation(
    invitationId: string,
    legacySavedToken: string | undefined,
  ): Promise<string | null> {
    const normalizedId = invitationId.toLowerCase();
    const cached = activeRevealedTokensByInvitationId[normalizedId] ?? legacySavedToken;
    if (cached) {
      return cached;
    }

    const result = await revealTokenMutation.mutateAsync({ invitationId });
    if (!result.rawToken) {
      await invalidateDirectory();
      return null;
    }

    const rawToken = result.rawToken;
    setRevealedTokensByInvitationId((prev) => ({
      ...prev,
      [normalizedId]: rawToken,
    }));
    return rawToken;
  }

  async function handleCopySharedLink(params: {
    readonly groupId: string;
    readonly householdName: string;
    readonly invitationId: string;
    readonly expiresAt: string | null;
    readonly isSyncedToWorkspace: boolean;
    readonly legacySavedToken: string | undefined;
  }): Promise<void> {
    let rawToken: string | null;
    try {
      rawToken = await resolveRawTokenForInvitation(params.invitationId, params.legacySavedToken);
    } catch {
      return;
    }

    if (!rawToken) {
      setActionError(
        'This link could not be retrieved because it was issued before shared sync or was replaced. Rotate the link to generate a new shared link.',
      );
      return;
    }

    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const fullUrl = `${origin}${buildPublicInvitationPath(rawToken)}`;

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(fullUrl);
        setCopiedInvitationId(params.invitationId);
        setActionError(null);
        window.setTimeout(() => {
          setCopiedInvitationId((current) => (current === params.invitationId ? null : current));
        }, 2500);
        return;
      }
    } catch {
      // Clipboard write can fail if the browser gesture timed out after async reveal; fall back to opening the QR card.
    }

    setOneTimeQrState({
      invitationId: params.invitationId,
      groupId: params.groupId,
      householdName: params.householdName,
      rawToken,
      expiresAt: params.expiresAt,
      isSyncedToWorkspace: params.isSyncedToWorkspace,
      isReopened: true,
    });
    setActionError(null);
    setActionFeedback('Opened the link & QR below so you can copy it directly.');
  }

  async function handleToggleSharedQr(params: {
    readonly groupId: string;
    readonly householdName: string;
    readonly invitationId: string;
    readonly expiresAt: string | null;
    readonly isSyncedToWorkspace: boolean;
    readonly legacySavedToken: string | undefined;
  }): Promise<void> {
    if (activeOneTimeQrState?.groupId === params.groupId) {
      setOneTimeQrState(null);
      return;
    }

    let rawToken: string | null;
    try {
      rawToken = await resolveRawTokenForInvitation(params.invitationId, params.legacySavedToken);
    } catch {
      return;
    }

    if (!rawToken) {
      setActionError(
        'This link could not be retrieved because it was issued before shared sync or was replaced. Rotate the link to generate a new shared link.',
      );
      return;
    }

    setActionError(null);
    setOneTimeQrState({
      invitationId: params.invitationId,
      groupId: params.groupId,
      householdName: params.householdName,
      rawToken,
      expiresAt: params.expiresAt,
      isSyncedToWorkspace: params.isSyncedToWorkspace,
      isReopened: true,
    });
  }

  return (
    <div className="space-y-6" data-testid="wedding-guest-directory-manager">
      {/* Metrics Summary */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="py-4">
            <p className="text-muted-foreground text-xs font-medium">Households</p>
            <p data-testid="metric-total-households" className="mt-1 text-2xl font-semibold">
              {directory.totalHouseholds}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4">
            <p className="text-muted-foreground text-xs font-medium">Named Guests</p>
            <p data-testid="metric-total-guests" className="mt-1 text-2xl font-semibold">
              {directory.totalGuests}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4">
            <p className="text-muted-foreground text-xs font-medium">Max Attendance Cap</p>
            <p data-testid="metric-total-capacity" className="mt-1 text-2xl font-semibold">
              {directory.totalCapacity}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4">
            <p className="text-muted-foreground text-xs font-medium">Active /i/… Links</p>
            <p data-testid="metric-active-links" className="mt-1 text-2xl font-semibold">
              {directory.activeLinksCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4">
            <p className="text-muted-foreground text-xs font-medium">Marked Shared</p>
            <p data-testid="metric-shared-links" className="mt-1 text-2xl font-semibold">
              {directory.sharedLinksCount}
            </p>
          </CardContent>
        </Card>
      </div>

      {!isWritable ? (
        <Card data-testid="guests-viewer-readonly-banner" className="bg-muted/30">
          <CardContent className="text-muted-foreground py-3 text-xs">
            You have <strong>Viewer</strong> access in this workspace. Household lists and link
            statuses are read-only; workspace owners, admins, and editors can add guests, import CSV
            files, or issue/revoke invitation links.
          </CardContent>
        </Card>
      ) : null}

      {wedding.status !== 'published' ? (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="py-3 text-xs leading-relaxed">
            <strong>Note on Unpublished Projects:</strong> You can organize households and pre-issue
            invitation QR cards while in Draft, and personal <code>/i/:token</code> links will
            automatically unlock once you publish a website snapshot.
          </CardContent>
        </Card>
      ) : null}

      {actionFeedback ? (
        <div
          role="status"
          data-testid="guests-action-feedback"
          className="flex items-center gap-2 rounded-lg border border-emerald-600/30 bg-emerald-500/5 px-3.5 py-2.5 text-xs font-medium"
        >
          <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
          <span>{actionFeedback}</span>
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          data-testid="guests-action-error"
          className="border-destructive/40 bg-destructive/5 text-destructive rounded-lg border px-3.5 py-2.5 text-xs font-medium"
        >
          {actionError}
        </div>
      ) : null}

      {/* Action Toolbar */}
      <div className="space-y-3">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="relative max-w-sm flex-1">
            <Search
              className="text-muted-foreground pointer-events-none absolute top-2.5 left-2.5 size-4"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Filter households or guest names…"
              aria-label="Filter households or guest names"
              data-testid="guests-search-input"
              className="pl-8"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={directory.totalHouseholds === 0}
              onClick={handleExportDirectoryCsv}
              data-testid="export-guest-directory-csv-button"
            >
              <Download className="size-4" aria-hidden="true" />
              Export Directory CSV
            </Button>
            {isWritable ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setShowCsvImport((prev) => !prev);
                    setShowCreateHousehold(false);
                  }}
                  data-testid="toggle-csv-import-button"
                >
                  <FileSpreadsheet className="size-4" aria-hidden="true" />
                  Import CSV
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setShowCreateHousehold((prev) => !prev);
                    setShowCsvImport(false);
                  }}
                  data-testid="open-create-household-button"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  New Household
                </Button>
              </>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter by celebration side"
          >
            <span className="text-muted-foreground mr-1 text-xs font-medium">Side:</span>
            {(
              [
                { id: 'all', label: 'All Sides' },
                ...GUEST_SIDE_OPTIONS.map((side) => ({
                  id: side,
                  label: GUEST_SIDE_LABELS[side],
                })),
              ] as const
            ).map((option) => (
              <Button
                key={option.id}
                type="button"
                size="sm"
                variant={sideFilter === option.id ? 'default' : 'outline'}
                aria-pressed={sideFilter === option.id}
                onClick={() => setSideFilter(option.id)}
                data-testid={`guests-side-filter-${option.id}`}
              >
                {option.label}
              </Button>
            ))}
          </div>

          {hasActiveFilters ? (
            <p data-testid="guests-filtered-count" className="text-muted-foreground text-xs">
              Showing {filteredHouseholds.length} of {directory.totalHouseholds} households
            </p>
          ) : null}
        </div>
      </div>

      {isWritable && showCsvImport ? (
        <CsvGuestImportCard
          isImporting={csvImportMutation.isPending}
          serverError={
            csvImportMutation.isError ? translateGuestError(csvImportMutation.error).message : null
          }
          existingHouseholdNames={directory.households.map((entry) => entry.group.display_name)}
          onImportHouseholds={async (households) => {
            await csvImportMutation.mutateAsync(households);
          }}
          onClose={() => setShowCsvImport(false)}
        />
      ) : null}

      {isWritable && showCreateHousehold ? (
        <HouseholdEditorPanel
          mode="create"
          isSubmitting={createGroupMutation.isPending}
          errorMessage={
            createGroupMutation.isError
              ? translateGuestError(createGroupMutation.error).message
              : null
          }
          onSubmitValues={async (values) => {
            await createGroupMutation.mutateAsync(values);
          }}
          onCancel={() => setShowCreateHousehold(false)}
        />
      ) : null}

      {/* Household Cards */}
      {filteredHouseholds.length === 0 ? (
        <Card data-testid="guests-empty-state">
          <CardContent className="py-12 text-center">
            <Users className="text-muted-foreground mx-auto mb-3 size-8" aria-hidden="true" />
            <p className="text-sm font-medium">
              {directory.totalHouseholds === 0
                ? 'No households added yet'
                : 'No households match your current filters'}
            </p>
            <p className="text-muted-foreground mt-1 text-xs">
              {directory.totalHouseholds === 0
                ? 'Create your first household group manually or bulk import a CSV spreadsheet.'
                : 'Try clearing your search or switching the celebration side filter above.'}
            </p>
            {directory.totalHouseholds > 0 && hasActiveFilters ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setSearchTerm('');
                  setSideFilter('all');
                }}
                data-testid="guests-clear-filters-button"
              >
                Clear Filters
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredHouseholds.map(
            ({
              group,
              guests,
              activeInvitation,
              revokedCount,
              hasStoredToken,
              activeInvitationIssuerName,
            }) => {
              const isEditingGroup = editingGroupId === group.id;
              const isConfirmingDelete = confirmDeleteGroupId === group.id;
              const isConfirmingRotate = confirmRotateGroupId === group.id;
              const isConfirmingRevoke = confirmRevokeGroupId === group.id;
              const isAddingGuest = addingGuestForGroupId === group.id;
              const isInvitationExpired =
                activeInvitation?.expires_at !== null &&
                activeInvitation?.expires_at !== undefined &&
                referenceTimestampMs > 0 &&
                Date.parse(activeInvitation.expires_at) <= referenceTimestampMs;

              const currentExpiryDraft =
                expiryDraftByGroupId[group.id] ??
                formatDateInputValue(activeInvitation?.expires_at ?? null);
              const activeInvNormalizedId = activeInvitation?.id.toLowerCase();
              const legacySavedToken =
                activeInvNormalizedId && !isInvitationExpired
                  ? legacySavedTokensByInvitationId[activeInvNormalizedId]
                  : undefined;
              const hasRevealedToken =
                activeInvNormalizedId !== undefined &&
                !isInvitationExpired &&
                Boolean(activeRevealedTokensByInvitationId[activeInvNormalizedId]);
              const isSyncedToWorkspace = hasStoredToken || hasRevealedToken;
              const canAccessSharedLink = isSyncedToWorkspace || Boolean(legacySavedToken);
              const isSyncingLegacy =
                activeInvNormalizedId !== undefined &&
                syncingInvitationIds.has(activeInvNormalizedId);
              const isRevealingThisInvitation =
                revealTokenMutation.isPending &&
                revealTokenMutation.variables?.invitationId === activeInvitation?.id;
              const isQrCardOpenForGroup = activeOneTimeQrState?.groupId === group.id;
              const issuerDisplay = activeInvitationIssuerName ?? 'an organizer';

              return (
                <div key={group.id} className="space-y-3">
                  <Card data-testid={`household-card-${group.id}`}>
                    <CardHeader className="pb-3">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <CardTitle className="text-lg">{group.display_name}</CardTitle>
                            <Badge variant="secondary">
                              Up to {group.max_attendees}{' '}
                              {group.max_attendees === 1 ? 'attendee' : 'attendees'}
                            </Badge>
                            <Badge variant="outline">
                              {guests.length}{' '}
                              {guests.length === 1 ? 'named member' : 'named members'}
                            </Badge>
                          </div>
                          {group.notes ? (
                            <CardDescription className="text-xs">
                              Organizer Note: {group.notes}
                            </CardDescription>
                          ) : null}
                        </div>

                        {isWritable ? (
                          <div className="flex flex-wrap gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setAddingGuestForGroupId(isAddingGuest ? null : group.id);
                                setEditingGroupId(null);
                              }}
                              data-testid={`add-guest-to-group-${group.id}`}
                            >
                              <UserPlus className="size-3.5" aria-hidden="true" />
                              Add Guest
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingGroupId(isEditingGroup ? null : group.id);
                                setAddingGuestForGroupId(null);
                              }}
                              data-testid={`edit-household-${group.id}`}
                            >
                              <Pencil className="size-3.5" aria-hidden="true" />
                              Edit
                            </Button>
                            {isConfirmingDelete ? (
                              <>
                                <Button
                                  type="button"
                                  variant="destructive"
                                  size="sm"
                                  disabled={deleteGroupMutation.isPending}
                                  onClick={() => deleteGroupMutation.mutate(group.id)}
                                  data-testid={`confirm-delete-household-${group.id}`}
                                >
                                  Confirm Delete
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setConfirmDeleteGroupId(null)}
                                >
                                  Cancel
                                </Button>
                              </>
                            ) : (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setConfirmDeleteGroupId(group.id)}
                                data-testid={`delete-household-${group.id}`}
                              >
                                <Trash2 className="size-3.5" aria-hidden="true" />
                                Delete
                              </Button>
                            )}
                          </div>
                        ) : null}
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-4">
                      {isWritable && isEditingGroup ? (
                        <HouseholdEditorPanel
                          mode="edit"
                          initialValues={{
                            displayName: group.display_name,
                            maxAttendees: group.max_attendees,
                            notes: group.notes,
                          }}
                          isSubmitting={updateGroupMutation.isPending}
                          errorMessage={
                            updateGroupMutation.isError
                              ? translateGuestError(updateGroupMutation.error).message
                              : null
                          }
                          onSubmitValues={async (values) => {
                            await updateGroupMutation.mutateAsync({ groupId: group.id, values });
                          }}
                          onCancel={() => setEditingGroupId(null)}
                        />
                      ) : null}

                      {isWritable && isAddingGuest ? (
                        <GuestMemberEditorPanel
                          mode="create"
                          householdName={group.display_name}
                          isSubmitting={createGuestMutation.isPending}
                          errorMessage={
                            createGuestMutation.isError
                              ? translateGuestError(createGuestMutation.error).message
                              : null
                          }
                          onSubmitValues={async (values) => {
                            await createGuestMutation.mutateAsync({
                              groupId: group.id,
                              values,
                              sortOrder: guests.length,
                            });
                          }}
                          onCancel={() => setAddingGuestForGroupId(null)}
                        />
                      ) : null}

                      {/* Household Members Table / List */}
                      <div className="space-y-2">
                        {guests.length === 0 ? (
                          <p className="text-muted-foreground text-xs italic">
                            No individual guests listed in this household yet.
                          </p>
                        ) : (
                          <ul className="divide-y rounded-lg border">
                            {guests.map((guest: GuestRow) => {
                              const isEditingThisGuest = editingGuestId === guest.id;
                              return (
                                <li
                                  key={guest.id}
                                  data-testid={`guest-row-${guest.id}`}
                                  className="p-3 text-sm"
                                >
                                  {isWritable && isEditingThisGuest ? (
                                    <GuestMemberEditorPanel
                                      mode="edit"
                                      householdName={group.display_name}
                                      initialValues={{
                                        firstName: guest.first_name,
                                        lastName: guest.last_name,
                                        email: guest.email,
                                        phone: guest.phone,
                                        side: guest.side,
                                        isChild: guest.is_child,
                                        dietaryNotes: guest.dietary_notes,
                                      }}
                                      isSubmitting={updateGuestMutation.isPending}
                                      errorMessage={
                                        updateGuestMutation.isError
                                          ? translateGuestError(updateGuestMutation.error).message
                                          : null
                                      }
                                      onSubmitValues={async (values) => {
                                        await updateGuestMutation.mutateAsync({
                                          groupId: group.id,
                                          guestId: guest.id,
                                          values,
                                        });
                                      }}
                                      onCancel={() => setEditingGuestId(null)}
                                    />
                                  ) : (
                                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                                      <div className="space-y-0.5">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <span className="font-medium">
                                            {guest.first_name} {guest.last_name}
                                          </span>
                                          <Badge variant="outline" className="text-[11px]">
                                            {GUEST_SIDE_LABELS[guest.side]}
                                          </Badge>
                                          {guest.is_child ? (
                                            <Badge variant="secondary" className="text-[11px]">
                                              Child
                                            </Badge>
                                          ) : null}
                                          {guest.dietary_notes ? (
                                            <Badge variant="outline" className="text-[11px]">
                                              Dietary: {guest.dietary_notes}
                                            </Badge>
                                          ) : null}
                                        </div>
                                        {guest.email || guest.phone ? (
                                          <p className="text-muted-foreground text-xs">
                                            {[guest.email, guest.phone].filter(Boolean).join(' · ')}
                                          </p>
                                        ) : null}
                                      </div>

                                      {isWritable ? (
                                        <div className="flex items-center gap-1">
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => setEditingGuestId(guest.id)}
                                            data-testid={`edit-guest-${guest.id}`}
                                          >
                                            Edit
                                          </Button>
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            disabled={deleteGuestMutation.isPending}
                                            onClick={() =>
                                              deleteGuestMutation.mutate({
                                                groupId: group.id,
                                                guestId: guest.id,
                                              })
                                            }
                                            data-testid={`delete-guest-${guest.id}`}
                                          >
                                            Remove
                                          </Button>
                                        </div>
                                      ) : null}
                                    </div>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>

                      {/* Invitation Token & QR Lifecycle Bar */}
                      <div
                        data-testid={`invitation-controls-${group.id}`}
                        className="bg-muted/30 flex flex-col justify-between gap-3 rounded-lg border p-3 lg:flex-row lg:items-center"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="flex items-center gap-1.5 text-xs font-semibold">
                              <KeyRound className="text-primary size-3.5" aria-hidden="true" />
                              Household /i/… Access
                            </span>
                            {!activeInvitation ? (
                              <Badge variant="outline" data-testid={`inv-status-${group.id}`}>
                                No Active Link
                              </Badge>
                            ) : isInvitationExpired ? (
                              <Badge variant="destructive" data-testid={`inv-status-${group.id}`}>
                                Expired
                              </Badge>
                            ) : (
                              <Badge variant="secondary" data-testid={`inv-status-${group.id}`}>
                                Active Link
                              </Badge>
                            )}

                            {activeInvitation ? (
                              <Badge variant="outline">
                                {INVITATION_DELIVERY_LABELS[activeInvitation.delivery_status]}
                              </Badge>
                            ) : null}

                            {revokedCount > 0 ? (
                              <span className="text-muted-foreground text-[11px]">
                                ({revokedCount} prior revoked)
                              </span>
                            ) : null}
                          </div>

                          <p className="text-muted-foreground text-xs">
                            {!activeInvitation
                              ? 'Issue a personal 256-bit link and printable QR code shared across workspace editors & admins.'
                              : `Issued by ${issuerDisplay} on ${new Date(activeInvitation.created_at).toLocaleDateString('en-US', { dateStyle: 'medium' })} · ${
                                  activeInvitation.expires_at
                                    ? `Expires ${new Date(activeInvitation.expires_at).toLocaleDateString('en-US', { dateStyle: 'medium' })}`
                                    : 'No expiration'
                                }`}
                          </p>
                        </div>

                        {isWritable ? (
                          <div className="flex flex-col items-end gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <div className="flex items-center gap-1.5">
                                <label
                                  htmlFor={`expiry-input-${group.id}`}
                                  className="text-muted-foreground text-xs"
                                >
                                  Expiry:
                                </label>
                                <Input
                                  id={`expiry-input-${group.id}`}
                                  data-testid={`inv-expiry-input-${group.id}`}
                                  type="date"
                                  value={currentExpiryDraft}
                                  onChange={(event) =>
                                    setExpiryDraftByGroupId((prev) => ({
                                      ...prev,
                                      [group.id]: event.target.value,
                                    }))
                                  }
                                  className="h-8 w-36 text-xs"
                                />
                              </div>

                              {activeInvitation ? (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={updateInvitationMetaMutation.isPending}
                                  onClick={() =>
                                    updateInvitationMetaMutation.mutate({
                                      invitationId: activeInvitation.id,
                                      deliveryStatus:
                                        activeInvitation.delivery_status === 'shared'
                                          ? 'not_shared'
                                          : 'shared',
                                      expiresAt:
                                        parseDateInputToFutureEndOfDayIso(currentExpiryDraft),
                                    })
                                  }
                                  data-testid={`toggle-shared-${group.id}`}
                                >
                                  {activeInvitation.delivery_status === 'shared'
                                    ? 'Mark Unshared'
                                    : 'Mark Shared'}
                                </Button>
                              ) : null}

                              {!activeInvitation ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={issueTokenMutation.isPending}
                                  onClick={() =>
                                    issueTokenMutation.mutate({
                                      groupId: group.id,
                                      householdName: group.display_name,
                                      expiresAt:
                                        parseDateInputToFutureEndOfDayIso(currentExpiryDraft),
                                    })
                                  }
                                  data-testid={`issue-invitation-${group.id}`}
                                >
                                  <RotateCw className="size-3.5" aria-hidden="true" />
                                  Issue Link &amp; QR
                                </Button>
                              ) : isConfirmingRotate ? (
                                <>
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    disabled={issueTokenMutation.isPending}
                                    onClick={() =>
                                      issueTokenMutation.mutate({
                                        groupId: group.id,
                                        householdName: group.display_name,
                                        expiresAt:
                                          parseDateInputToFutureEndOfDayIso(currentExpiryDraft),
                                      })
                                    }
                                    data-testid={`confirm-rotate-invitation-${group.id}`}
                                  >
                                    Confirm Rotate
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setConfirmRotateGroupId(null)}
                                  >
                                    Cancel
                                  </Button>
                                </>
                              ) : (
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={issueTokenMutation.isPending}
                                  onClick={() => {
                                    setConfirmRotateGroupId(group.id);
                                    setConfirmRevokeGroupId(null);
                                  }}
                                  data-testid={`issue-invitation-${group.id}`}
                                >
                                  <RotateCw className="size-3.5" aria-hidden="true" />
                                  Rotate Link &amp; QR
                                </Button>
                              )}

                              {activeInvitation ? (
                                isConfirmingRevoke ? (
                                  <>
                                    <Button
                                      type="button"
                                      variant="destructive"
                                      size="sm"
                                      disabled={revokeTokenMutation.isPending}
                                      onClick={() =>
                                        revokeTokenMutation.mutate({
                                          groupId: group.id,
                                          invitationId: activeInvitation.id,
                                        })
                                      }
                                      data-testid={`confirm-revoke-invitation-${group.id}`}
                                    >
                                      Confirm Revoke
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => setConfirmRevokeGroupId(null)}
                                    >
                                      Cancel
                                    </Button>
                                  </>
                                ) : (
                                  <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    disabled={revokeTokenMutation.isPending}
                                    onClick={() => {
                                      setConfirmRevokeGroupId(group.id);
                                      setConfirmRotateGroupId(null);
                                    }}
                                    data-testid={`revoke-invitation-${group.id}`}
                                  >
                                    <ShieldBan className="size-3.5" aria-hidden="true" />
                                    Revoke
                                  </Button>
                                )
                              ) : null}
                            </div>

                            {activeInvitation && isConfirmingRotate ? (
                              <p
                                role="alert"
                                data-testid={`rotate-warning-${group.id}`}
                                className="text-destructive text-right text-[11px] font-medium"
                              >
                                {activeInvitation.delivery_status === 'shared'
                                  ? 'Warning: This link is marked Shared — rotating will immediately break the link/QR guests already received.'
                                  : 'Rotating replaces the current link and immediately invalidates any previously copied URL or QR.'}
                              </p>
                            ) : null}

                            {activeInvitation && isConfirmingRevoke ? (
                              <p
                                role="alert"
                                data-testid={`revoke-warning-${group.id}`}
                                className="text-destructive text-right text-[11px] font-medium"
                              >
                                Guests using the current link or QR will immediately lose access.
                              </p>
                            ) : null}
                          </div>
                        ) : null}
                      </div>

                      {isWritable && activeInvitation && !isInvitationExpired ? (
                        canAccessSharedLink ? (
                          <div
                            data-testid={`saved-invitation-bar-${group.id}`}
                            className="flex flex-col justify-between gap-2.5 rounded-lg border border-emerald-600/30 bg-emerald-500/5 px-3 py-2.5 sm:flex-row sm:items-center"
                          >
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <Link2 className="size-3.5 text-emerald-700" aria-hidden="true" />
                              <span className="font-medium">Shared invitation link &amp; QR</span>
                              <span className="text-muted-foreground hidden sm:inline">
                                {!hasStoredToken && legacySavedToken
                                  ? isSyncingLegacy
                                    ? '· Syncing from this browser…'
                                    : '· Saved on this browser · Syncing to workspace'
                                  : '· Same link for workspace owners, admins, and editors'}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isRevealingThisInvitation}
                                onClick={() =>
                                  void handleCopySharedLink({
                                    groupId: group.id,
                                    householdName: group.display_name,
                                    invitationId: activeInvitation.id,
                                    expiresAt: activeInvitation.expires_at,
                                    isSyncedToWorkspace,
                                    legacySavedToken,
                                  })
                                }
                                data-testid={`copy-saved-link-${group.id}`}
                              >
                                {copiedInvitationId === activeInvitation.id ? (
                                  <>
                                    <Check className="size-3.5" aria-hidden="true" />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="size-3.5" aria-hidden="true" />
                                    Copy Link
                                  </>
                                )}
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isRevealingThisInvitation}
                                onClick={() =>
                                  void handleToggleSharedQr({
                                    groupId: group.id,
                                    householdName: group.display_name,
                                    invitationId: activeInvitation.id,
                                    expiresAt: activeInvitation.expires_at,
                                    isSyncedToWorkspace,
                                    legacySavedToken,
                                  })
                                }
                                data-testid={`toggle-saved-qr-${group.id}`}
                              >
                                <QrCode className="size-3.5" aria-hidden="true" />
                                {isRevealingThisInvitation
                                  ? 'Loading…'
                                  : isQrCardOpenForGroup
                                    ? 'Hide Link & QR'
                                    : 'Show Link & QR'}
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div
                            data-testid={`legacy-invitation-bar-${group.id}`}
                            className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2.5 text-xs"
                          >
                            Issued by <strong>{issuerDisplay}</strong> before shared sync. Have them
                            open this page on their original browser to sync it automatically, or
                            rotate to generate a new shared link (which deactivates their link).
                          </div>
                        )
                      ) : null}
                    </CardContent>
                  </Card>

                  {isQrCardOpenForGroup && activeOneTimeQrState ? (
                    <IssuedInvitationQrCard
                      householdName={activeOneTimeQrState.householdName}
                      rawToken={activeOneTimeQrState.rawToken}
                      expiresAt={activeOneTimeQrState.expiresAt}
                      isSyncedToWorkspace={activeOneTimeQrState.isSyncedToWorkspace}
                      isReopened={Boolean(activeOneTimeQrState.isReopened)}
                      onDismiss={() => setOneTimeQrState(null)}
                    />
                  ) : null}
                </div>
              );
            },
          )}
        </div>
      )}
    </div>
  );
}
