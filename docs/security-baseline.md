# Security Baseline

## 1. Browser Key Model & Actual Authorization Boundary

- **Frontend credentials:** Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` may be passed to Vite (`VITE_*` variables are compiled directly into public browser assets).
- **Server-only credentials:** Supabase secret keys (`sb_secret_...`), legacy `service_role` JWTs, `SUPABASE_ACCESS_TOKEN`, and database passwords must **never** be placed in `.env` variables prefixed with `VITE_` or committed to Git.
- **True security boundary:** The publishable key identifies the project to Supabase APIs; **PostgreSQL Row Level Security (RLS), explicit table/function `GRANT`s, and transactional database functions** are the actual security boundary. Runtime checks in `src/lib/validation/env.ts` catch accidental misconfiguration early but never replace RLS.

---

## 2. Supabase RLS & Function Rules

1. **Enable RLS on every table** in `public` (and any exposed schema) in the same migration that creates the table.
2. **Explicit role targeting:** Use `TO authenticated` or `TO anon` in policies — never the deprecated `auth.role()` helper.
3. **Always pair `TO authenticated` with ownership/membership predicates:** `TO authenticated` alone only checks login state. Every policy must verify workspace membership (`workspace_members`) using `(select auth.uid())`.
4. **Update policies require both `USING` and `WITH CHECK`:** Prevents cross-workspace reassignment of `workspace_id` or `wedding_id`.
5. **Never trust `user_metadata` for authorization:** `raw_user_meta_data` is user-editable.
6. **Prefer `SECURITY INVOKER`; harden every `SECURITY DEFINER` function:** Use `SECURITY DEFINER` only for narrowly scoped operations (such as `app_private` RLS membership helpers, atomic workspace RBAC RPCs, `auth.users` sync/guard triggers, and token-verified RSVP submission). Always set `OWNER TO postgres` and `SET search_path = ''`, schema-qualify all references, `REVOKE ALL ... FROM PUBLIC, anon, authenticated`, grant `EXECUTE` to `authenticated` only on callable helpers/RPCs, and leave trigger functions with zero API execution grants.
7. **Profile & co-member email privacy (`Phase 1`):** `public.profiles` `SELECT` RLS is strictly self-only (`id = (SELECT auth.uid())`), and `authenticated` holds column-scoped `UPDATE (full_name)` only. Workspace member directories read via `public.list_workspace_members(p_workspace_id)`, which returns `full_name` and `role` to all members while returning co-member `email` values only to `owner` and `admin` (`NULL` for `editor` and `viewer`).
8. **Multi-wedding & workspace isolation (`Phase 2`):** `anon` holds zero privileges on `public.weddings`, `public.wedding_settings`, `public.create_wedding`, and `public.duplicate_wedding`. `authenticated` holds column-scoped `UPDATE` privileges (excluding `id`, `workspace_id`, `archived_at`, `duplicated_from_wedding_id`, `created_by`), `editor`+ can create/duplicate/update/archive weddings, only `owner`/`admin` can permanently delete weddings, and cross-workspace duplication is blocked in PostgreSQL (`P0002 WEDDING_NOT_FOUND`).

---

## 3. Guest Tokens, Public Routes & Media Isolation

- **Invitation tokens:** Generate cryptographically random tokens (`>= 128 bits` entropy). Store only their SHA-256 `token_hash` in `public.invitations` for public `/i/:token` verification, and store active raw tokens encrypted-at-rest in Supabase Vault (readable only by workspace `owner`, `admin`, and `editor` members via `SECURITY DEFINER` RPC and automatically deleted on rotation, revocation, or deletion). Support expiration and revocation, exclude raw and hashed tokens from logical backups, and never echo raw `:token` parameters into DOM error states or logs.
- **Draft vs. public isolation:** Unauthenticated visitors can read only active `published_versions` snapshots for published weddings — never draft builder configs or `guests` / `guest_groups` directories.
- **Media storage (deferred until Media phase):** Do not create unrestricted public storage buckets. Organizer draft uploads remain private by default; only assets explicitly referenced by published invitations are exposed for public read.
- **Schema-driven rendering safety:** All theme and section configurations are validated with Zod; arbitrary HTML injection and script execution are prohibited.

---

## 4. HTTP Headers, CSP, DOM-XSS Prevention & Secret Scanning

- **Production HTTP Security Headers (`vercel.json`, finalized in `Phase 9`):**
  - `Content-Security-Policy`: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.supabase.co; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'` (`src/lib/validation/zodConfig.ts` enables Zod v4 `jitless: true` at boot so `script-src 'self'` operates without `'unsafe-eval'` or `'unsafe-inline'`, and `themePresets.ts` uses offline system font stacks so zero third-party font CDNs are contacted).
  - `Strict-Transport-Security`: `max-age=63072000; includeSubDomains; preload`
  - `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and `X-Frame-Options: DENY`.
- **DOM-XSS & Error-Boundary Hardening (`Phase 9`):**
  - `eslint.config.js` mechanically forbids `dangerouslySetInnerHTML`, `eval`, `new Function`, and implied string evaluation across `src/**/*.{ts,tsx}`.
  - `AppErrorBoundary.tsx` redacts `/i/:token` segments in diagnostics and renders safe, token-free recovery messages on unexpected runtime faults.
- **Complementary secret checks:**
  1. `scripts/scan-secrets.mjs` inspects Git-tracked files (excluding documented `.env.example` placeholders) and built `dist/` assets for secret prefixes, service-role JWTs, private keys, and connection strings.
  2. CI runs `gitleaks` alongside GitHub repository secret scanning to protect commit history.
