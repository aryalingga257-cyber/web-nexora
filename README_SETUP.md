# NEXORA 2.0 — Account & Resource Access Edition

## Included
- `index.html`, `business.html`: original profile/business pages preserved with the same embedded profile artwork and six resource entries.
- `auth.html`: email/password signup/login, password recovery request, Google OAuth and Facebook OAuth via Supabase Auth.
- `settings.html`: account profile (including avatar URL), theme/accent/language/notification preferences, global sign-out, safe account deletion notice.
- `dashboard.html`, `favorites.html`, `activity.html`
- `admin.html`: admin-only resource editor backed by RLS-protected Supabase table.
- `help.html`, `about.html`, `terms.html`, `privacy.html`, `reset-password.html`
- `nexora-core.js`, `supabase-config.js`, `supabase-schema.sql`

## 1. Configure Supabase
1. Create a project at https://supabase.com/.
2. Open Project Settings → API. Copy Project URL and anon/public key.
3. Edit `supabase-config.js` and replace `YOUR_SUPABASE_PROJECT_URL` and `YOUR_SUPABASE_ANON_KEY`.
4. In Supabase SQL Editor, run all of `supabase-schema.sql`.
5. Authentication → URL Configuration: set Site URL to your deployed Netlify URL and add Redirect URLs:
   - `https://YOUR-SITE.netlify.app/**`
   - `http://localhost:8888/**` (local testing only)

## 2. Enable email authentication
In Authentication → Providers → Email, enable Email. For production, configure SMTP so verification and password reset emails can be delivered. Keep email confirmation enabled.

## 3. Google OAuth
1. Create OAuth 2.0 Web application credentials in Google Cloud Console.
2. Add the Supabase callback URL shown in Supabase Authentication → Providers → Google as an Authorized redirect URI in Google Cloud.
3. Copy Google Client ID and Client Secret into the Supabase Google provider settings (NOT into frontend files).
4. Enable Google provider in Supabase. OAuth redirect back to your Netlify URL is already initiated by the app.

## 4. Facebook OAuth
1. Create an app in Meta for Developers and add Facebook Login.
2. Set the Valid OAuth Redirect URI to the Supabase callback URL shown in Supabase provider settings.
3. Copy App ID and App Secret into Supabase Authentication → Providers → Facebook.
4. Enable Facebook provider in Supabase.

Never put Google Client Secret, Facebook App Secret, or Supabase `service_role` key in `supabase-config.js` or any public HTML/JS.

## 5. Admin role
1. Register your own account.
2. In Supabase Authentication → Users, copy your user's UUID.
3. Run the commented SQL command at the bottom of `supabase-schema.sql`, replacing the UUID:
   `update public.profiles set role='admin' where id='YOUR_AUTH_USER_UUID';`
4. Visit `/admin.html`. Normal users are denied by database RLS.

## 6. Netlify deploy
Upload the entire extracted `NEXORA_Pro` folder (not individual HTML files). `index.html` must be at the folder root. All files must remain together.

## Important security / implementation notes
- The Supabase anon key is intended for public clients; security depends on RLS. Never expose service_role keys.
- Resource policy is enforced server-side by the `check_resource_access` Postgres function, with RLS on the underlying tables. Unauthorized callers receive only an access decision, not the protected source URL. Frontend checks improve UX but are not the security boundary.
- `restricted` resources are visible only to roles in `allowed_roles`.
- Account deletion is deliberately not simulated in browser. For real deletion, deploy a Supabase Edge Function that verifies the user session and performs Auth Admin deletion server-side using the secret service role key. The key must stay in Edge Function secrets.
- `Logout all devices` uses Supabase global sign-out. Session revocation behavior follows Supabase Auth.
- The profile theme/language preferences are persisted; the original profile theme remains Dark Premium by default. Light/system visual switching can be extended across all legacy CSS variables in a later styling pass.
- Resource IDs in the seed table match the six existing resource IDs. Hyper Island is seeded as `account_required`; other existing sample resources are public.
- Replace placeholder URLs with verified official resource URLs before making downloads available.


## 7. NEXORA HTML Converter
- Open `converter.html` from the NEXORA hamburger menu.
- HTML and ZIP files are read locally in the browser. The converter does not upload project contents to Supabase or another server.
- ZIP extraction has safeguards: 35 MB compressed upload limit, 1,500 file limit, and 120 MB expanded-content limit.
- JSZip and CodeMirror are loaded from public CDNs, so those libraries require an internet connection. A plain-text editor fallback is available if CodeMirror does not load.
- Preview runs in a sandboxed iframe and resolves local relative assets using temporary Blob URLs. Some advanced project setups (server-side routes, backend APIs, build tools, service workers, and complex ES module/import maps) need a real development server and are not fully emulated.
- Use **Export Project ZIP** to download the current working copy. Edits are kept in the page's memory until exported; closing or refreshing the page discards them.
- Only open projects from sources you trust. Sandbox permissions are restricted, but previewed scripts still execute inside the isolated preview frame.
