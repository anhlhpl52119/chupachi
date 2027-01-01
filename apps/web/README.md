# Web API client

`openapi-typescript` generates the types from the backend's OpenAPI 3.1 schema. `openapi-fetch` uses those types with native Fetch, so no Axios or ofetch layer is needed.

## Development

From the repository root, use `dev` to start Vite with the checked-in types. It does not fetch the schema. Open `http://localhost:5173`:

```sh
bun run --cwd apps/web dev
```

- `VITE_API_BASE_URL` is the browser client's base URL (default: `/api`). To bypass the proxy in development, set it to `http://localhost:3000`. The API must allow the frontend origin with credentialed CORS.
- `VITE_API_PROXY_TARGET` is the Vite dev proxy's upstream (default: `http://localhost:3000`).

Set these in `apps/web/.env.local` or the shell as needed. `VITE_*` values are public; never put secrets in them. The dev proxy strips `/api` before forwarding, and rewrites the refresh cookie's `Path=/v1/auth` to `Path=/api/v1/auth`. TLS verification stays enabled.

For local agent testing, set `VITE_AGENT_AUTO_LOGIN=true`, `VITE_AGENT_PHONE`, and `VITE_AGENT_PASSWORD` in `apps/web/.env.local`. After session restore, the dev server attempts to log in once if no session exists. A failed restore is not replaced by an automatic login; an unsuccessful login falls back to the login screen. Auto-login never runs in production, and signing out does not auto-login again until the page reloads. These variables are visible to the browser: use only a disposable local test account, never real credentials, and do not commit the file. Restart Vite after changing them.

In production, configure the same `/api` routing and cookie-path rewrite on your reverse proxy if you use the default base URL. If you instead use an absolute cross-origin API URL, the backend must allow the web origin with credentialed CORS, and the frontend and backend must still be same-site for the refresh cookie (`SameSite=Strict`).

Vue Router uses HTML5 history. Serve the built `index.html` for direct app-route requests such as `/login`; do not apply this fallback to `/api` or static asset requests.

## Web Push test

Web Push is optional. On the API host, generate a dedicated VAPID key pair with `bunx --cwd apps/api web-push generate-vapid-keys` and put its public and private values in `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` in the API's private environment, together with `VAPID_SUBJECT=mailto:you@example.com` (or an HTTPS contact URL). Do not commit the values or expose the private key to the frontend or logs. Restart the API after configuration. An absent, incomplete, invalid, or mismatched configuration returns 503 from push routes. Apply the pending API migration with `make -C apps/api db-migrate-up`; do not reset a non-disposable database. Regenerate database types after migration as that target does.

The application must be served from a secure context (HTTPS, or localhost where the browser permits it). The Vite development server does not register the production service worker; build and serve the production bundle for push testing, using a trusted HTTPS certificate on a phone. On iOS/iPadOS 16.4 or later, open the HTTPS site in Safari, use Share → Add to Home Screen, and launch the installed Home Screen app; notification permission is requested only when tapping **Bật thông báo** in settings. Then tap **Gửi thông báo thử**. Check system notification settings and Focus mode if delivery is not visible. On other supported browsers, install or open the HTTPS PWA, enable notifications in settings, then send a test. Test on a real device: browser emulation does not prove background delivery. A successful request means the push service accepted the message, not that the notification was displayed.

The server accepts only HTTPS subscriptions at `fcm.googleapis.com` (Chromium-based browsers), `updates.push.services.mozilla.com` (Firefox), and `web.push.apple.com` or a single subdomain of `push.apple.com` (Safari). Other push providers are intentionally unsupported. Delivery does not follow redirects and rejects non-public DNS results at connection time. Only the authenticated account's stored endpoint can be used; no user or message can be selected by the client. Test sends are limited to five per user per five minutes, and registration/removal are also rate-limited. A 404/410 from the push service removes the matching expired record; disable and re-enable on the device to restore it. Before switching accounts on a shared device, disable notifications while signed in to the original account. When rotating VAPID keys, users must disable and re-enable notifications on each device; the old key pair must remain confidential.

API contract (all routes require an access token): `GET /v1/push/key` returns `{ publicKey }`; `PUT /v1/push/subscription` takes `{ endpoint, keys: { p256dh, auth } }`; `DELETE /v1/push/subscription` and `POST /v1/push/test` take `{ endpoint }` and return `{ ok: true }`. The endpoint is obtained from this browser's `PushSubscription`, not a user-selected recipient. Reusing another account's endpoint is rejected with 409. The server retains subscriptions across logout until explicitly disabled, expired, or their account is deleted.

## Global dialogs

`DialogProvider` is mounted once in `App.vue`. Call `useDialog()` in component setup to share its dialog state through VueUse's `createSharedComposable`; no plugin registration is needed. Dialog contents are rendered under the root app, so app-level plugins, router and provides work; providers local to the caller are not inherited. The shared state is intended for this client-side app and is shared across Vue instances; VueUse does not share it during SSR.

```ts
import EditProfile from '@/components/EditProfile.vue';
import { useDialog } from '@/composables/useDialog';

const { showDialog, destroyAll } = useDialog();
const handle = showDialog({
  component: EditProfile,
  title: 'Edit profile', // required visible and accessible title
  description: 'Update your profile details.', // optional accessible description
  width: 600, // pixels; a CSS width such as '40rem' is also accepted
  props: { userId: '123', onSaved: (id: string) => console.log(id) },
  onClose: () => console.log('closed'),
});
handle.close(); // idempotent, closes this dialog only
// destroyAll() closes all current dialogs and alerts, top first.
```

`props` is type-checked against the component's declared props and emitted-event listeners; omit it when there are no required props. Inside the content, use the existing `<DialogClose as-child>` around a button to close its own dialog, or pass a callback/listener as a prop. The host supplies the accessible title and close button, Escape/outside dismissal and focus handling. Dialogs stack in opening order, and widths are capped to the viewport. `onClose` runs once for every dismissal, including `destroyAll`; callbacks may open new dialogs, which are not part of that `destroyAll` operation. All snapshot callbacks run even if one throws, then the first error is rethrown.

Closing a non-top dialog leaves focus alone and passes its return target to the next dialog in the stack. Closing the top dialog restores its target on the next Vue tick, provided the stack has not changed and the target remains connected; `destroyAll` similarly restores the bottom dialog's target. A callback that opens or closes another dialog cancels stale pending restoration. On provider unmount, the service is permanently disposed: existing dialogs are closed top first, all callbacks are attempted, and attempts to open new dialogs throw. Mount the provider once for the lifetime of the app; the shared state is released when its last subscribed scope is disposed.

For a browser smoke test, temporarily call `showDialog` from a button with a content component that opens another dialog, then check keyboard focus, Escape and outside-click dismissal of the top dialog, focus restoration, small-screen width, and `destroyAll`; remove the temporary test UI afterwards.

## Global alert dialogs

`AlertDialogProvider` is mounted in `App.vue`. `showAlert` renders built-in Reka alert-dialog buttons; no content component is required.

```ts
const { showAlert } = useDialog();
const handle = showAlert({
  type: 'confirm',
  title: 'Xóa mục này?',
  description: 'Không thể hoàn tác thao tác này.',
  confirmLabel: 'Xóa', // defaults to Xác nhận
  destructive: true, // optional destructive styling for the confirm action
  cancelLabel: 'Hủy', // default
  width: 480, // pixels or CSS width, default 384px
  onConfirm: () => console.log('confirmed'),
  onCancel: () => console.log('cancelled'),
  onClose: () => console.log('closed'),
});
showAlert({ type: 'info', title: 'Thông tin', description: 'Đã lưu.', closeLabel: 'Đóng' });
showAlert({
  type: 'error',
  title: 'Lỗi',
  description: 'Không thể lưu.',
  onClose: () => console.log('closed'),
});
```

Confirm has two buttons; info and error have one close button. Set `destructive: true` for confirmations of destructive actions. The cancel or close button receives initial focus. Outside interaction cannot dismiss alerts; Escape cancels a confirmation or closes info/error. `onConfirm` runs only for confirmation, `onCancel` only for the cancel button or Escape, and `onClose` runs once after either callback on every closure. `handle.close()`, `destroyAll()`, and provider disposal invoke only `onClose`, not `onCancel` or `onConfirm`. Closures are idempotent, and `onClose` still runs if the action callback throws.

Alert and ordinary dialogs share opening order, z-index and focus restoration; `destroyAll` closes both kinds in top-first order. Callback-opened dialogs are not included in the current `destroyAll` snapshot. On unmount each provider closes its own entries and rejects subsequent opens.

## Update the types

The backend serves `/openapi.json` only in development. Regenerate after API contract changes and commit `src/lib/api/schema.d.ts` as generated; install, type-check, and build do not fetch the schema.

```sh
bun run --cwd apps/web api:generate http://localhost:3000/openapi.json
```

You can substitute a trusted local JSON or YAML schema file (use an absolute path when running from the repository root). Append `--check` to verify the checked-in output without replacing it.

## Make requests

```ts
import { api, publicApi } from '@/lib/api';

const health = await publicApi.GET('/');
const profile = await api.GET('/v1/auth/me');
```

- Use `publicApi` for public endpoints: it never adds a bearer or renews a session.
- Use `api` for authenticated endpoints: it attaches the in-memory bearer only for the configured API origin. Keep the default transport for authenticated calls; a per-call `fetch` override replaces it.
- Both clients use `credentials: 'include'`. The browser manages the HttpOnly refresh cookie; the access token is lost on reload and is never written to browser storage.

Vue Router waits for one session restore on startup. The login form and logout button use `session.login()` and `session.logout()`, which exchange credentials or the refresh cookie without a bearer. A protected response with status 401 can trigger one shared refresh and one retry of the original request. A 401 from the refresh endpoint clears the in-memory session and sends users on protected routes to `/login`. A transient refresh failure rejects the request without signing the user out. Other HTTP statuses and failed network requests aren't retried, and failed logout does not claim the cookie was cleared.

Check `response.ok` or `response.status` on openapi-fetch's `{ data, error, response }`: some non-2xx responses are missing from the OpenAPI contract. Handle rejected promises (e.g. network, decoding, or transient refresh errors) separately.

Run the frontend session tests from the repository root:

```sh
bun test apps/web/tests/session.test.ts
```
