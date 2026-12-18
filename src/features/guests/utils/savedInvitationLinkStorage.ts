const SAVED_INVITATION_LINKS_PREFIX = 'wedding_platform:saved_invitation_links:v1:';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_RAW_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;

export function getSavedInvitationLinksStorageKey(
  userId: string,
  workspaceId: string,
  weddingId: string,
): string {
  return `${SAVED_INVITATION_LINKS_PREFIX}${userId}:${workspaceId}:${weddingId}`;
}

function writeSavedInvitationTokens(
  userId: string,
  workspaceId: string,
  weddingId: string,
  tokensByInvitationId: Record<string, string>,
): void {
  if (typeof window === 'undefined') {
    return;
  }
  const key = getSavedInvitationLinksStorageKey(userId, workspaceId, weddingId);
  try {
    if (Object.keys(tokensByInvitationId).length === 0) {
      window.localStorage.removeItem(key);
      return;
    }
    window.localStorage.setItem(key, JSON.stringify(tokensByInvitationId));
  } catch {
    // Ignore storage quota / private-mode restrictions; in-memory state remains authoritative.
  }
}

export function readSavedInvitationTokens(
  userId: string,
  workspaceId: string,
  weddingId: string,
): Record<string, string> {
  if (typeof window === 'undefined') {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(
      getSavedInvitationLinksStorageKey(userId, workspaceId, weddingId),
    );
    if (!raw) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const sanitized: Record<string, string> = {};
    for (const [invitationId, token] of Object.entries(parsed)) {
      if (
        UUID_PATTERN.test(invitationId) &&
        typeof token === 'string' &&
        SAFE_RAW_TOKEN_PATTERN.test(token)
      ) {
        sanitized[invitationId.toLowerCase()] = token;
      }
    }
    return sanitized;
  } catch {
    return {};
  }
}

export function saveInvitationToken(
  userId: string,
  workspaceId: string,
  weddingId: string,
  invitationId: string,
  rawToken: string,
): Record<string, string> {
  const current = readSavedInvitationTokens(userId, workspaceId, weddingId);
  if (!UUID_PATTERN.test(invitationId) || !SAFE_RAW_TOKEN_PATTERN.test(rawToken)) {
    return current;
  }
  const next: Record<string, string> = {
    ...current,
    [invitationId.toLowerCase()]: rawToken,
  };
  writeSavedInvitationTokens(userId, workspaceId, weddingId, next);
  return next;
}

export function removeSavedInvitationToken(
  userId: string,
  workspaceId: string,
  weddingId: string,
  invitationId: string,
): Record<string, string> {
  const current = readSavedInvitationTokens(userId, workspaceId, weddingId);
  const normalizedId = invitationId.toLowerCase();
  if (!(normalizedId in current)) {
    return current;
  }
  const next: Record<string, string> = {};
  for (const [id, token] of Object.entries(current)) {
    if (id !== normalizedId) {
      next[id] = token;
    }
  }
  writeSavedInvitationTokens(userId, workspaceId, weddingId, next);
  return next;
}

export function pruneSavedInvitationTokens(
  userId: string,
  workspaceId: string,
  weddingId: string,
  activeInvitationIds: ReadonlySet<string>,
): Record<string, string> {
  const current = readSavedInvitationTokens(userId, workspaceId, weddingId);
  const normalizedActiveIds = new Set(Array.from(activeInvitationIds, (id) => id.toLowerCase()));
  const next: Record<string, string> = {};
  let changed = false;

  for (const [id, token] of Object.entries(current)) {
    if (normalizedActiveIds.has(id)) {
      next[id] = token;
    } else {
      changed = true;
    }
  }

  if (changed) {
    writeSavedInvitationTokens(userId, workspaceId, weddingId, next);
  }
  return changed ? next : current;
}
