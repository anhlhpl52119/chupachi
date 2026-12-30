<script setup lang="ts">
import { useChat } from '@ai-sdk/vue';
import { useLocalStorage } from '@vueuse/core';
import { DefaultChatTransport, isToolUIPart, type UIMessage } from 'ai';
import { nanoid } from 'nanoid';
import { computed, nextTick, onMounted, ref, watch } from 'vue';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { session } from '@/lib/api';
import { chatRequest, toolSucceeded, toolSummary } from '@/lib/chat-history';

const input = ref('');
const endpoint = new URL(
  `${(import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')}/v1/agents/chat`,
  document.baseURI,
).href;
const conversationsEndpoint = endpoint.replace(/\/chat$/, '/conversations');
const conversationId = useLocalStorage(
  computed(() => `chupachi:chat:${session.currentUser.value?.id ?? 'unknown'}`),
  '',
);
const loading = ref(true);
const unavailable = ref(false);
const pending = ref(false);
const notice = ref('');
let expiredDuringSend = false;
const { messages, status, error, sendMessage, clearError, stop } = useChat({
  generateId: nanoid,
  transport: new DefaultChatTransport({
    api: endpoint,
    fetch: async (input, init) => {
      const response = await session.fetchChat(input, init);
      expiredDuringSend = response.status === 404;
      return response;
    },
    prepareSendMessagesRequest: ({ messages: history }) => ({
      body: chatRequest(conversationId.value, history),
    }),
  }),
});
const busy = computed(
  () => loading.value || status.value === 'submitted' || status.value === 'streaming',
);
watch(
  () => session.currentUser.value?.id,
  (id, previous) => {
    if (previous !== undefined && id !== previous) {
      void stop();
      messages.value = [];
      input.value = '';
      unavailable.value = true;
    }
  },
);

onMounted(async () => {
  try {
    await session.loadCurrentUser();
    if (!session.currentUser.value) throw new Error('Profile unavailable');
    const userId = session.currentUser.value.id;
    await nextTick();
    if (!conversationId.value) return;
    const response = await session.fetchChat(`${conversationsEndpoint}/${conversationId.value}`);
    if (session.currentUser.value?.id !== userId) throw new Error('Session changed');
    if (response.status === 404) {
      conversationId.value = '';
      notice.value =
        'Hội thoại đã hết hạn hoặc không còn khả dụng. Hãy kiểm tra Thu chi trước khi bắt đầu lại.';
      return;
    }
    if (!response.ok) throw new Error('Conversation unavailable');
    const data = (await response.json()) as { messages: UIMessage[]; pending: boolean };
    if (session.currentUser.value?.id !== userId) throw new Error('Session changed');
    messages.value = data.messages;
    pending.value = data.pending;
  } catch {
    unavailable.value = true;
  } finally {
    loading.value = false;
  }
});

async function submit() {
  const text = input.value.trim();
  if (!text || busy.value || error.value || pending.value || unavailable.value) return;
  if (!session.currentUser.value) {
    unavailable.value = true;
    return;
  }
  const userId = session.currentUser.value.id;
  loading.value = true;
  try {
    if (!conversationId.value) {
      const response = await session.fetchChat(conversationsEndpoint, { method: 'POST' });
      if (!response.ok) throw new Error('Unable to create conversation');
      const data = (await response.json()) as { conversationId: string };
      if (session.currentUser.value?.id !== userId) throw new Error('Session changed');
      conversationId.value = data.conversationId;
    }
    if (session.currentUser.value?.id !== userId) throw new Error('Session changed');
    input.value = '';
    notice.value = '';
    await sendMessage({ text });
    if (expiredDuringSend) {
      conversationId.value = '';
      messages.value = [];
      clearError();
      notice.value =
        'Hội thoại đã hết hạn hoặc không còn khả dụng. Hãy kiểm tra Thu chi trước khi bắt đầu lại.';
      expiredDuringSend = false;
    }
  } catch {
    unavailable.value = true;
  } finally {
    loading.value = false;
  }
}

function startNew() {
  conversationId.value = '';
  messages.value = [];
  pending.value = false;
  unavailable.value = false;
  notice.value = '';
  clearError();
}
</script>

<template>
  <main class="mx-auto flex max-w-3xl flex-col gap-4 px-5 py-5 sm:px-8">
    <p class="text-sm text-muted-foreground">
      Trò chuyện để ghi thu chi. Vui lòng kiểm tra lại thông tin trước khi gửi.
    </p>
    <Button
      type="button"
      variant="outline"
      class="min-h-11 self-end"
      :disabled="busy"
      @click="startNew"
      >Hội thoại mới</Button
    >
    <p v-if="notice" role="status" class="text-sm text-muted-foreground">{{ notice }}</p>
    <div v-if="!messages.length" class="rounded-xl border bg-card p-5 text-sm text-card-foreground">
      Bạn có thể cung cấp loại thu hoặc chi, số tiền VND và ngày giao dịch.
    </div>
    <section aria-label="Hội thoại" aria-live="polite" class="flex flex-col gap-3">
      <Card
        v-for="message in messages"
        :key="message.id"
        :class="message.role === 'user' ? 'ml-6 bg-secondary' : 'mr-6'"
      >
        <CardContent class="space-y-2 p-4">
          <p class="text-xs font-semibold text-muted-foreground">
            {{ message.role === 'user' ? 'Bạn' : 'Trợ lý' }}
          </p>
          <template v-for="(part, index) in message.parts" :key="index">
            <p v-if="part.type === 'text'" class="text-sm break-words whitespace-pre-wrap">
              {{ part.text }}
            </p>
            <div v-else-if="isToolUIPart(part)" class="rounded-lg border p-3 text-sm" role="status">
              <span
                v-if="
                  part.state === 'output-available' &&
                  toolSucceeded(part.output) &&
                  !busy &&
                  !error &&
                  !pending
                "
              >
                Đã ghi giao dịch. {{ toolSummary(part.input) }} Vui lòng kiểm tra mục Thu chi.
              </span>
              <span
                v-else-if="
                  part.state === 'output-available' &&
                  (error || pending || !toolSucceeded(part.output))
                "
                >Không xác nhận được giao dịch. Kiểm tra mục Thu chi trước khi thử lại.</span
              >
              <span v-else-if="part.state === 'output-error'"
                >Không xác nhận được giao dịch. Kiểm tra mục Thu chi trước khi thử lại.</span
              >
              <span v-else>Đang xử lý giao dịch…</span>
            </div>
          </template>
        </CardContent>
      </Card>
      <p v-if="busy" class="text-sm text-muted-foreground" role="status">Đang trả lời…</p>
    </section>
    <div
      v-if="error || pending || unavailable"
      role="alert"
      class="rounded-xl border border-destructive p-4 text-sm"
    >
      <p>
        Không thể hoàn tất câu trả lời. Giao dịch có thể đã được ghi; hãy kiểm tra mục Thu chi trước
        khi gửi lại.
      </p>
      <Button type="button" variant="outline" class="mt-3 min-h-11" @click="startNew"
        >Bắt đầu hội thoại mới</Button
      >
    </div>
    <form class="flex items-end gap-2" @submit.prevent="submit">
      <label for="chat-input" class="sr-only">Tin nhắn</label>
      <textarea
        id="chat-input"
        v-model="input"
        rows="2"
        maxlength="8000"
        :disabled="busy || !!error || pending || unavailable"
        placeholder="Nhập tin nhắn…"
        class="min-h-14 flex-1 resize-y rounded-md border border-input bg-background px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
      />
      <Button
        type="submit"
        class="min-h-11"
        :disabled="busy || !!error || pending || unavailable || !input.trim()"
        >Gửi</Button
      >
    </form>
  </main>
</template>
