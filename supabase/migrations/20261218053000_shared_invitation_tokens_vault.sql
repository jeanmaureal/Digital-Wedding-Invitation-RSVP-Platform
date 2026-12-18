-- ============================================================================
-- Shared Encrypted Household Invitation Tokens via Supabase Vault
-- ============================================================================
-- Syncs active 256-bit household invitation links and QR codes across all
-- workspace owners, admins, and editors while keeping `public.invitations`
-- SHA-256 hash-only for public `/i/:token` resolution and logical backups.
-- ============================================================================

-- 1. Trigger cleanup: delete Vault secrets when an invitation is revoked or deleted
CREATE OR REPLACE FUNCTION app_private.cleanup_invitation_vault_secret()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE'
     OR (
       TG_OP = 'UPDATE'
       AND OLD.status = 'active'::public.invitation_status
       AND NEW.status = 'revoked'::public.invitation_status
     )
  THEN
    DELETE FROM vault.secrets
     WHERE name = 'invitation_token:' || OLD.id::text;
  END IF;

  RETURN NULL;
END;
$$;

ALTER FUNCTION app_private.cleanup_invitation_vault_secret() OWNER TO postgres;
REVOKE ALL ON FUNCTION app_private.cleanup_invitation_vault_secret()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS invitations_cleanup_vault_secret ON public.invitations;
CREATE TRIGGER invitations_cleanup_vault_secret
  AFTER UPDATE OF status OR DELETE ON public.invitations
  FOR EACH ROW
  EXECUTE FUNCTION app_private.cleanup_invitation_vault_secret();

-- 2. Update `public.issue_household_invitation` to store the raw token in Vault
CREATE OR REPLACE FUNCTION public.issue_household_invitation(
  p_workspace_id uuid,
  p_wedding_id uuid,
  p_group_id uuid,
  p_expires_at timestamptz DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id uuid;
  v_caller_role public.workspace_role;
  v_raw_token text;
  v_token_hash text;
  v_invitation public.invitations;
BEGIN
  v_caller_id := (SELECT auth.uid());
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: Authentication is required to issue household invitation links.'
      USING ERRCODE = '42501';
  END IF;

  IF p_workspace_id IS NULL OR p_wedding_id IS NULL OR p_group_id IS NULL THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Workspace ID, wedding ID, and household group ID are required.'
      USING ERRCODE = '22023';
  END IF;

  IF p_expires_at IS NOT NULL AND p_expires_at <= pg_catalog.now() THEN
    RAISE EXCEPTION 'INVALID_INVITATION_EXPIRY: Invitation expiration timestamp must be in the future.'
      USING ERRCODE = '22023';
  END IF;

  SELECT wm.role
    INTO v_caller_role
    FROM public.workspace_members wm
   WHERE wm.workspace_id = p_workspace_id
     AND wm.user_id = v_caller_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'WORKSPACE_ACCESS_DENIED: You do not have access to this workspace.'
      USING ERRCODE = '42501';
  END IF;

  IF v_caller_role NOT IN (
    'owner'::public.workspace_role,
    'admin'::public.workspace_role,
    'editor'::public.workspace_role
  ) THEN
    RAISE EXCEPTION 'INSUFFICIENT_WORKSPACE_ROLE: Only workspace owners, admins, and editors can issue or rotate invitation links.'
      USING ERRCODE = '42501';
  END IF;

  PERFORM 1
    FROM public.guest_groups gg
   WHERE gg.workspace_id = p_workspace_id
     AND gg.wedding_id = p_wedding_id
     AND gg.id = p_group_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'HOUSEHOLD_NOT_FOUND: Household group not found in this wedding project.'
      USING ERRCODE = 'P0002';
  END IF;

  -- Generate 32 CSPRNG bytes (256 bits entropy >> 128 bits minimum), encoded as 43-char base64url.
  v_raw_token := pg_catalog.translate(
    pg_catalog.rtrim(
      pg_catalog.regexp_replace(
        pg_catalog.encode(extensions.gen_random_bytes(32), 'base64'),
        E'[\\r\\n\\s]+',
        '',
        'g'
      ),
      '='
    ),
    '+/',
    '-_'
  );

  v_token_hash := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(v_raw_token, 'UTF8')),
    'hex'
  );

  -- Revoke any currently active invitation for this household before inserting the rotated hash.
  UPDATE public.invitations inv
     SET status = 'revoked'::public.invitation_status,
         revoked_at = pg_catalog.now()
   WHERE inv.workspace_id = p_workspace_id
     AND inv.wedding_id = p_wedding_id
     AND inv.group_id = p_group_id
     AND inv.status = 'active'::public.invitation_status;

  INSERT INTO public.invitations (
    group_id,
    wedding_id,
    workspace_id,
    token_hash,
    status,
    delivery_status,
    expires_at,
    issued_by
  )
  VALUES (
    p_group_id,
    p_wedding_id,
    p_workspace_id,
    v_token_hash,
    'active'::public.invitation_status,
    'not_shared'::public.invitation_delivery_status,
    p_expires_at,
    v_caller_id
  )
  RETURNING * INTO v_invitation;

  PERFORM vault.create_secret(
    v_raw_token,
    'invitation_token:' || v_invitation.id::text,
    'Encrypted active household invitation token'
  );

  RETURN pg_catalog.jsonb_build_object(
    'rawToken', v_raw_token,
    'invitation', pg_catalog.jsonb_build_object(
      'id', v_invitation.id,
      'groupId', v_invitation.group_id,
      'weddingId', v_invitation.wedding_id,
      'workspaceId', v_invitation.workspace_id,
      'status', v_invitation.status,
      'deliveryStatus', v_invitation.delivery_status,
      'expiresAt', CASE
        WHEN v_invitation.expires_at IS NULL THEN NULL
        ELSE pg_catalog.to_char(v_invitation.expires_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      END,
      'revokedAt', NULL,
      'issuedBy', v_invitation.issued_by,
      'createdAt', pg_catalog.to_char(v_invitation.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'updatedAt', pg_catalog.to_char(v_invitation.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    )
  );
END;
$$;

ALTER FUNCTION public.issue_household_invitation(uuid, uuid, uuid, timestamptz) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.issue_household_invitation(uuid, uuid, uuid, timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.issue_household_invitation(uuid, uuid, uuid, timestamptz)
  TO authenticated;

-- 3. Read-only Vault availability & issuer metadata per active invitation (`STABLE`, workspace members)
CREATE OR REPLACE FUNCTION public.get_wedding_invitation_vault_state(
  p_workspace_id uuid,
  p_wedding_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id uuid;
  v_caller_role public.workspace_role;
  v_can_reveal boolean;
  v_result jsonb;
BEGIN
  v_caller_id := (SELECT auth.uid());
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: Authentication is required to inspect invitation sync state.'
      USING ERRCODE = '42501';
  END IF;

  IF p_workspace_id IS NULL OR p_wedding_id IS NULL THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Workspace ID and wedding ID are required.'
      USING ERRCODE = '22023';
  END IF;

  SELECT wm.role
    INTO v_caller_role
    FROM public.workspace_members wm
   WHERE wm.workspace_id = p_workspace_id
     AND wm.user_id = v_caller_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'WORKSPACE_ACCESS_DENIED: You do not have access to this workspace.'
      USING ERRCODE = '42501';
  END IF;

  PERFORM 1
    FROM public.weddings w
   WHERE w.workspace_id = p_workspace_id
     AND w.id = p_wedding_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'WEDDING_NOT_FOUND: Wedding project not found in this workspace.'
      USING ERRCODE = 'P0002';
  END IF;

  v_can_reveal := v_caller_role IN (
    'owner'::public.workspace_role,
    'admin'::public.workspace_role,
    'editor'::public.workspace_role
  );

  SELECT COALESCE(
    pg_catalog.jsonb_object_agg(
      inv.id::text,
      pg_catalog.jsonb_build_object(
        'hasStoredToken', (v_can_reveal AND vs.id IS NOT NULL),
        'issuerName', p.full_name
      )
    ),
    '{}'::jsonb
  )
  INTO v_result
  FROM public.invitations inv
  LEFT JOIN public.profiles p
    ON p.id = inv.issued_by
  LEFT JOIN vault.secrets vs
    ON v_can_reveal
   AND vs.name = 'invitation_token:' || inv.id::text
  WHERE inv.workspace_id = p_workspace_id
    AND inv.wedding_id = p_wedding_id
    AND inv.status = 'active'::public.invitation_status;

  RETURN v_result;
END;
$$;

ALTER FUNCTION public.get_wedding_invitation_vault_state(uuid, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_wedding_invitation_vault_state(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_wedding_invitation_vault_state(uuid, uuid)
  TO authenticated;

-- 4. Reveal an active household invitation token from Vault (`editor`+)
CREATE OR REPLACE FUNCTION public.reveal_household_invitation_token(
  p_workspace_id uuid,
  p_wedding_id uuid,
  p_invitation_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id uuid;
  v_caller_role public.workspace_role;
  v_invitation public.invitations;
  v_raw_token text;
BEGIN
  v_caller_id := (SELECT auth.uid());
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: Authentication is required to reveal household invitation links.'
      USING ERRCODE = '42501';
  END IF;

  IF p_workspace_id IS NULL OR p_wedding_id IS NULL OR p_invitation_id IS NULL THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Workspace ID, wedding ID, and invitation ID are required.'
      USING ERRCODE = '22023';
  END IF;

  SELECT wm.role
    INTO v_caller_role
    FROM public.workspace_members wm
   WHERE wm.workspace_id = p_workspace_id
     AND wm.user_id = v_caller_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'WORKSPACE_ACCESS_DENIED: You do not have access to this workspace.'
      USING ERRCODE = '42501';
  END IF;

  IF v_caller_role NOT IN (
    'owner'::public.workspace_role,
    'admin'::public.workspace_role,
    'editor'::public.workspace_role
  ) THEN
    RAISE EXCEPTION 'INSUFFICIENT_WORKSPACE_ROLE: Only workspace owners, admins, and editors can reveal shared invitation links.'
      USING ERRCODE = '42501';
  END IF;

  SELECT *
    INTO v_invitation
    FROM public.invitations inv
   WHERE inv.workspace_id = p_workspace_id
     AND inv.wedding_id = p_wedding_id
     AND inv.id = p_invitation_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVITATION_NOT_FOUND: Invitation record not found in this wedding project.'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_invitation.status <> 'active'::public.invitation_status
     OR (v_invitation.expires_at IS NOT NULL AND v_invitation.expires_at <= pg_catalog.now())
  THEN
    RETURN pg_catalog.jsonb_build_object(
      'invitationId', v_invitation.id,
      'rawToken', NULL
    );
  END IF;

  SELECT ds.decrypted_secret
    INTO v_raw_token
    FROM vault.decrypted_secrets ds
   WHERE ds.name = 'invitation_token:' || v_invitation.id::text;

  IF v_raw_token IS NOT NULL
     AND pg_catalog.encode(
           pg_catalog.sha256(pg_catalog.convert_to(v_raw_token, 'UTF8')),
           'hex'
         ) <> v_invitation.token_hash
  THEN
    v_raw_token := NULL;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'invitationId', v_invitation.id,
    'rawToken', v_raw_token
  );
END;
$$;

ALTER FUNCTION public.reveal_household_invitation_token(uuid, uuid, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.reveal_household_invitation_token(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reveal_household_invitation_token(uuid, uuid, uuid)
  TO authenticated;

-- 5. Sync a pre-Vault browser-local invitation token after verifying its SHA-256 hash (`editor`+)
CREATE OR REPLACE FUNCTION public.sync_household_invitation_token(
  p_workspace_id uuid,
  p_wedding_id uuid,
  p_invitation_id uuid,
  p_raw_token text
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_id uuid;
  v_caller_role public.workspace_role;
  v_token text;
  v_invitation public.invitations;
  v_secret_name text;
BEGIN
  v_caller_id := (SELECT auth.uid());
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: Authentication is required to sync household invitation links.'
      USING ERRCODE = '42501';
  END IF;

  IF p_workspace_id IS NULL OR p_wedding_id IS NULL OR p_invitation_id IS NULL THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Workspace ID, wedding ID, and invitation ID are required.'
      USING ERRCODE = '22023';
  END IF;

  SELECT wm.role
    INTO v_caller_role
    FROM public.workspace_members wm
   WHERE wm.workspace_id = p_workspace_id
     AND wm.user_id = v_caller_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'WORKSPACE_ACCESS_DENIED: You do not have access to this workspace.'
      USING ERRCODE = '42501';
  END IF;

  IF v_caller_role NOT IN (
    'owner'::public.workspace_role,
    'admin'::public.workspace_role,
    'editor'::public.workspace_role
  ) THEN
    RAISE EXCEPTION 'INSUFFICIENT_WORKSPACE_ROLE: Only workspace owners, admins, and editors can sync invitation links.'
      USING ERRCODE = '42501';
  END IF;

  v_token := pg_catalog.btrim(COALESCE(p_raw_token, ''));
  IF v_token !~ '^[A-Za-z0-9_-]{32,128}$' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Invitation token format is invalid.'
      USING ERRCODE = '22023';
  END IF;

  SELECT *
    INTO v_invitation
    FROM public.invitations inv
   WHERE inv.workspace_id = p_workspace_id
     AND inv.wedding_id = p_wedding_id
     AND inv.id = p_invitation_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVITATION_NOT_FOUND: Invitation record not found in this wedding project.'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_invitation.status <> 'active'::public.invitation_status
     OR (v_invitation.expires_at IS NOT NULL AND v_invitation.expires_at <= pg_catalog.now())
  THEN
    RETURN pg_catalog.jsonb_build_object(
      'synced', false,
      'alreadyStored', false
    );
  END IF;

  IF pg_catalog.encode(
       pg_catalog.sha256(pg_catalog.convert_to(v_token, 'UTF8')),
       'hex'
     ) <> v_invitation.token_hash
  THEN
    RAISE EXCEPTION 'TOKEN_HASH_MISMATCH: Provided invitation token does not match the active invitation record.'
      USING ERRCODE = '22023';
  END IF;

  v_secret_name := 'invitation_token:' || v_invitation.id::text;

  IF EXISTS (
    SELECT 1
      FROM vault.secrets vs
     WHERE vs.name = v_secret_name
  ) THEN
    RETURN pg_catalog.jsonb_build_object(
      'synced', true,
      'alreadyStored', true
    );
  END IF;

  PERFORM vault.create_secret(
    v_token,
    v_secret_name,
    'Encrypted active household invitation token (synced from issuing browser)'
  );

  RETURN pg_catalog.jsonb_build_object(
    'synced', true,
    'alreadyStored', false
  );
END;
$$;

ALTER FUNCTION public.sync_household_invitation_token(uuid, uuid, uuid, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.sync_household_invitation_token(uuid, uuid, uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_household_invitation_token(uuid, uuid, uuid, text)
  TO authenticated;
