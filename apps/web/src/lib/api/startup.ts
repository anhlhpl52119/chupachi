import { readonly, shallowRef } from 'vue';

interface StartupSession {
  isAuthenticated: { readonly value: boolean };
  restoreFailed: { readonly value: boolean };
  restore: () => Promise<void>;
  login: (body: { phone: string; password: string }) => Promise<void>;
}

interface AgentLoginConfig {
  enabled: boolean;
  phone?: string;
  password?: string;
}

export function createSessionStartup(session: StartupSession, agent: AgentLoginConfig) {
  const agentLoginFailed = shallowRef(false);
  let startup: Promise<void> | undefined;

  function restore() {
    return (startup ??= (async () => {
      await session.restore();
      if (!agent.enabled || session.isAuthenticated.value || session.restoreFailed.value) return;
      if (!agent.phone?.trim() || !agent.password) {
        agentLoginFailed.value = true;
        return;
      }
      try {
        await session.login({ phone: agent.phone.trim(), password: agent.password });
      } catch {
        agentLoginFailed.value = true;
      }
    })());
  }

  return { restore, agentLoginFailed: readonly(agentLoginFailed) };
}
