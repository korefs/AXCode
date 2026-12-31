# Axurion Connect private beta

Run this fork against a dedicated Clerk application, Cloudflare account resources and a private
PostgreSQL database. Local pairing and Tailscale work before these services exist.

## Admission and deployment

1. In the dedicated Clerk application, enable email verification and choose
   [Invite-only](https://clerk.com/docs/guides/secure/restricting-access#invite-only) before sharing
   its public key. Leave public sign-up and the waitlist off. Configure the CLI, JWT template and
   native redirects below.
2. Keep `AXURION_BETA_EMAILS` in the private relay environment only. Use comma-separated
   primary email addresses. The relay checks the verified primary address for session and OAuth
   tokens, including mobile token exchange. An empty list denies access. The relay cannot prevent
   account creation in Clerk, so both controls matter.
3. Verify the domain belongs to the selected Cloudflare account before setting
   `RELAY_API_ZONE_NAME` and `RELAY_TUNNEL_ZONE_NAME`. Use the same active root zone for both
   to keep hostnames one level deep. Reserve `relay`, `app` and the `mail` sending subdomain.
   Configure the relay's Clerk credentials, audience and deletion webhook. Keep APNs, FCM, Axiom
   and T3 Chat off for the initial pilot.
4. Prepare [private PostgreSQL](#private-postgresql). Set and back up the
   [state passphrase](../../infra/state-key/README.md) before the first
   [relay deployment](../../infra/relay/README.md#deployment).
   Verify that the plan uses the expected Hyperdrive and creates no PlanetScale resources.
   Keep Clerk development credentials out of production builds and deployments.
5. Build the hosted web client and the release clients with the same public settings below.
   Check that the hosted page at `/connect` loads and complete a test login with an invited
   account before inviting the rest. Verify that an uninvited address cannot sign up. In
   Sharing & access, enable device approval to review each new device.

To add a tester, update the relay secret, redeploy and invite that exact address from Clerk.
To remove a tester, revoke any unclaimed invitation or ban the account, remove its address
and redeploy. Previously issued tokens and host sessions can remain valid until expiration.
For immediate removal on a host, revoke access in Sharing & access, including any separate
direct pairings. The relay list never controls direct or Tailscale pairing.

## Private PostgreSQL

The beta uses a dedicated Coolify PostgreSQL resource with persistent storage and no published
port. Use `RELAY_DATABASE_PROVIDER=coolify` in `infra/relay/.env` and set `RELAY_POSTGRES_STAGE`
to the one Alchemy stage allowed to use the database. Provision a separate database and VPC
service for each additional stage. The database lives independently of the Worker.

- Run the ordered [PostgreSQL migrations](../../infra/relay/migrations/postgres) as the owner of
  `axurion_connect` before upgrading the Worker. Check names and hashes against
  `public.relay_migrations`. Grant `axurion_relay` only SELECT, INSERT, UPDATE and DELETE on the
  application tables, including any new tables. Keep migration history and DDL owner-only.
- Attach a dedicated `cloudflared` connector to the private Docker network. Use QUIC,
  mount the tunnel token as a read-only file and leave public hostnames unset. Configure a
  [TCP Workers VPC service](https://developers.cloudflare.com/hyperdrive/configuration/connect-to-private-database-vpc/)
  for PostgreSQL on port 5432 using the internal container hostname. The database needs no
  public DNS record.
- The initial beta instance manages TLS in PostgreSQL on the data volume. Coolify's SSL toggle
  does not reflect this setup. Upload only the public `$PGDATA/ca.crt` to Cloudflare and select
  it on the VPC service with `verify_full`. The server certificate must cover the internal
  hostname. Rotate the certificate and trust bundle before expiration.
- Create a Hyperdrive for that VPC service using the runtime role, disable query caching and
  set the origin connection limit to 10. Set `RELAY_POSTGRES_HYPERDRIVE_ID` to the resulting
  ID. Alchemy looks up the existing Hyperdrive and leaves its lifecycle and credentials in
  Cloudflare. For a new Alchemy-managed Hyperdrive, omit that ID and supply
  `RELAY_POSTGRES_VPC_SERVICE_ID` and the runtime role's `RELAY_POSTGRES_PASSWORD` instead.
  Test the [remote binding](https://developers.cloudflare.com/hyperdrive/configuration/local-development/)
  and confirm TLS with `SELECT ssl, version FROM pg_stat_ssl WHERE pid = pg_backend_pid()`.
- Configure off-server backups and test a restore before admitting beta users. A single VPS
  has no automatic failover.

## Public application configuration

Axurion Connect stays disabled in a fresh clone. Use the root `.env.local` for development.
For release builds, export the public variables from the ignored `.env.axurion-production`
in the build process. The build reads process variables ahead of `.env.local`. Keep the
inherited `T3CODE_` variable names.

```dotenv
T3CODE_CLERK_PUBLISHABLE_KEY=<publishable key>
T3CODE_CLERK_JWT_TEMPLATE=<JWT template name>
T3CODE_CLERK_CLI_OAUTH_CLIENT_ID=<public OAuth application client ID>
T3CODE_RELAY_URL=https://relay.example.com
T3CODE_HOSTED_APP_URL=https://app.example.com
T3CODE_CLERK_PASSKEY_RP_DOMAINS=clerk.app.example.com
```

`CLERK_SECRET_KEY` belongs only in relay secrets, never in client config. Client and bundled-server builds embed these values at build time; EAS preview/production environments need the publishable key, JWT template, and relay URL.

### Publish the hosted beta on Cloudflare

Use a fresh output directory for each release. From the repository root, run these commands
in a shell with the production Cloudflare account selected, Node.js 26, npm and Wrangler 4 on the path.
Keep the relay environment out of this shell. The hosted app is public, including its assets.
The private beta gate applies to account creation and relay access.

```sh
set -eu
out=$(mktemp -d)
set -a
. ./.env.axurion-production
set +a
unset VITE_HTTP_URL VITE_WS_URL
export APP_VERSION=0.3.1 # Set the release version for both builds.
export VITE_HOSTED_APP_CHANNEL=latest VITE_RELEASE_CHANNEL=stable T3CODE_WEB_SOURCEMAP=0
export VITE_HOSTED_APP_URL="$T3CODE_HOSTED_APP_URL"
(cd apps/web && vp build --outDir "$out/web")
node scripts/apply-web-brand-assets.ts production "$out/web"
(cd apps/server && AXCODE_CLI_OUT_DIR="$out" vp pack)
(cd "$out/axcode-cli" && archive=$(npm pack --ignore-scripts --silent) && mv "$archive" "$out/web/axcode.tgz")
# Keep upstream mobile app associations and the build manifest outside the public assets.
mv "$out/web/.well-known" "$out/associations"
mv "$out/web/.vite" "$out/build-info"
cat > "$out/web/_headers" <<'EOF'
/*
  X-Robots-Tag: noindex, nofollow
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
/axcode.tgz
  Content-Type: application/octet-stream
  Cache-Control: no-cache
EOF
cat > "$out/wrangler.json" <<EOF
{
  "name": "axurion-connect-web",
  "compatibility_date": "2026-12-01",
  "workers_dev": false,
  "preview_urls": false,
  "routes": [{ "pattern": "$(node -p 'new URL(process.env.T3CODE_HOSTED_APP_URL).hostname')", "custom_domain": true }],
  "assets": { "directory": "./web", "not_found_handling": "single-page-application" }
}
EOF
wrangler deploy --config "$out/wrangler.json" --dry-run
```

Check the target hostname, production publishable key and relay URL before running
`wrangler deploy --config "$out/wrangler.json"`. Verify the hosted root, `/connect` and the
entry script over HTTPS. The relay should return 200 for `/health` and 401 for an
unauthenticated request to `/v1/environments`. Verify the public package in isolation.

```sh
curl -fsSL "$T3CODE_HOSTED_APP_URL/axcode.tgz" -o "$out/download.tgz"
cmp "$out/download.tgz" "$out/web/axcode.tgz"
npm install -g --prefix "$out/probe" "$T3CODE_HOSTED_APP_URL/axcode.tgz"
AXCODE_HOME="$out/test-home" "$out/probe/bin/axcode" connect status
```

Remove the temporary build after verification. Follow the [host installation guide](../user/install.md)
for the interactive login. A user service can run `axcode connect --resume` after that login.
It only resumes a previously requested, unrevoked managed link. Use the same OS account and
`AXCODE_HOME` as the interactive login. Keep the CLI outside the temporary build directory.

## Clerk setup

Use a [production instance](https://clerk.com/docs/guides/development/deployment/production)
scoped to the hosted client (`app.example.com`) so unrelated hosts on the same root domain
stay outside its session scope. Add Clerk's CNAME records as DNS-only in Cloudflare. Keep an
existing valid parent DMARC policy. Check both the frontend API and account portal certificates.
Verify invite-only mode on the production instance before inviting anyone. For the beta,
enable email and [GitHub](https://clerk.com/docs/guides/configure/auth-strategies/social-connections/github).
Register a GitHub OAuth App with the hosted client as its homepage and the exact callback
from Clerk Production, such as `https://clerk.app.example.com/v1/oauth_callback`. Keep the
GitHub client secret in Clerk. The CLI uses a separate OAuth application issued by Clerk.

Keep the live key pair, audience, beta list and deployment settings together in the ignored
`infra/relay/.env.production`. From `infra/relay`, pass `--stage prod --env-file .env.production`
to both `alchemy plan` and `alchemy deploy`. Selecting the stage alone still loads `.env`.

### CLI OAuth application

Create a public OAuth application in Clerk (authorization code + PKCE):

1. Redirect URI: `http://127.0.0.1:34338/callback`
2. Scopes: `openid`, `profile`, `email`, `offline_access`
3. Enable **Device authorization grant** (required for headless/SSH login; enable it on the OAuth application).
4. Set `T3CODE_CLERK_CLI_OAUTH_CLIENT_ID` to its public client ID.

### JWT template

Create a Clerk JWT template named `t3-relay` with `{ "aud": "t3-code-relay" }`. Set `T3CODE_CLERK_JWT_TEMPLATE=t3-relay` on clients and `CLERK_JWT_AUDIENCE=t3-code-relay` on the relay.

### Desktop OAuth redirects

Enable Clerk's Native API. In production, allow `axcode://app/` as an SSO redirect and
`axcode://app` in `allowed_origins`. Keep `axcode-dev://app/` and `axcode-dev://app` on
the development instance. Preserve existing entries when updating `allowed_origins`.

### Android native sign-in redirects

In Clerk **Native applications > Allowlist for mobile SSO redirect**, use the callback
for the Android package you own in that environment. Replace the upstream package IDs below
with the fork's registered IDs before enabling mobile SSO.

| Variant     | Callback                                      |
| ----------- | --------------------------------------------- |
| Development | `clerk://com.t3tools.t3code.dev.callback`     |
| Preview     | `clerk://com.t3tools.t3code.preview.callback` |
| Production  | `clerk://com.t3tools.t3code.callback`         |

### Account deletion webhook

Under Clerk **Webhooks**, add an endpoint at `https://<relay domain>/v1/webhooks/clerk` subscribed to `user.deleted`, and set its signing secret as `CLERK_WEBHOOK_SIGNING_SECRET` on the relay. Deleting a user in Clerk then records the deletion, and the relay's five-minute cron tears down their managed tunnels and deletes their relay rows, retrying until a pass succeeds after the user's relay tokens have expired. Each deletion is a row in `relay_account_deletions`: pending while `completed_at` is null (`attempts` climbing means it keeps failing), then kept as the record of which account was deleted and when. Before restoring the relay database from a backup, export `relay_account_deletions`: the backup may predate some requests. After the restore, insert the exported rows that are missing, then set `completed_at` back to null on every row so the restored data is deleted again. Without the secret the route answers 404.

Each deletion whose `user.deleted` event carries the user's primary email address gets a notice once deletion completes. The address is kept in `notify_email` only until then. The relay sends through Cloudflare Email Sending from `noreply@mail.<RELAY_API_ZONE_NAME>`. The `prod` stage creates that sending subdomain, and every other stage sends from it, so those stages can send only after `prod` has deployed it. A notice that keeps failing is retried on each sweep and given up after a day; `notify_email` is cleared either way.

## Android FCM push setup

The relay sends Android push notifications directly via FCM HTTP v1 (no Expo Push account required):

1. Register each Android package (`com.t3tools.t3code.{dev,preview}` / `com.t3tools.t3code`) in Firebase and download `google-services.json`.
2. Pass `T3CODE_ANDROID_GOOGLE_SERVICES_FILE=/abs/path/google-services.json` when prebuilding/building locally or as an EAS file variable (available to fingerprint generation as well).
3. Enable the FCM API and store the Firebase service-account JSON only in the relay's `FCM_SERVICE_ACCOUNT` secret (never in EAS app env or the repo). Set `APNS_ENABLED=false` for an Android-only relay stage.
4. For local smoke/watch verification without deploying a relay, use `vp run push:android:smoke` and `vp run push:android:watch` from `infra/relay`.

## Desktop passkeys

For a signed macOS build (`co.axurion.axcode`):

1. Create an explicit macOS App ID with **Associated Domains** and a matching distribution provisioning profile.
2. In Clerk Native API settings, add an iOS app with the same Apple Team ID and bundle ID, and verify `https://<frontend-api>/.well-known/apple-app-site-association` includes `<TEAM_ID>.com.t3tools.t3code`.
3. Configure signing per [Apple signing and notarization](./03_release.md#apple-signing-and-notarization-macos). Local signed builds use `T3CODE_APPLE_TEAM_ID`, `T3CODE_MACOS_PROVISIONING_PROFILE`, and optionally `T3CODE_CLERK_PASSKEY_RP_DOMAINS`. Bump the build version after changing Associated Domains so macOS refreshes cached Shared Web Credentials.

Unsigned `dev:desktop` cannot exercise passkeys. For renderer HMR with passkeys, launch an installed signed build against `vp run dev:web`:

```sh
VITE_DEV_SERVER_URL=http://127.0.0.1:5733 T3CODE_PORT=13773 \
  "/Applications/T3 Code (Alpha).app/Contents/MacOS/T3 Code (Alpha)"
```
