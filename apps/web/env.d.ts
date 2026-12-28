/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string;
  readonly VITE_AGENT_AUTO_LOGIN?: string;
  readonly VITE_AGENT_PHONE?: string;
  readonly VITE_AGENT_PASSWORD?: string;
}
