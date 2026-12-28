import { createApiSession } from './session';
import { createSessionStartup } from './startup';

export { SessionError } from './session';

export const { api, publicApi, session } = createApiSession(
  import.meta.env.VITE_API_BASE_URL || '/api',
  document.baseURI,
);

export const sessionStartup = createSessionStartup(
  session,
  import.meta.env.DEV
    ? {
        enabled: import.meta.env.VITE_AGENT_AUTO_LOGIN === 'true',
        phone: import.meta.env.VITE_AGENT_PHONE,
        password: import.meta.env.VITE_AGENT_PASSWORD,
      }
    : { enabled: false },
);
