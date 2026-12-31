<script setup lang="ts">
import { useChat } from '@ai-sdk/vue';
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  MessageCirclePlusIcon,
  ReceiptTextIcon,
} from '@lucide/vue';
import { useLocalStorage } from '@vueuse/core';
import { DefaultChatTransport, isToolUIPart, type UIMessage } from 'ai';
import { nanoid } from 'nanoid';
import { DrawerHandle } from 'reka-ui';
import { computed, nextTick, onMounted, ref, watch } from 'vue';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Bubble, BubbleContent } from '@/components/ui/bubble';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { DrawerClose } from '@/components/ui/drawer';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Message, MessageContent } from '@/components/ui/message';
import { session } from '@/lib/api';
import { chatRequest, streamFinished, toolFields, toolStatus } from '@/lib/chat-history';

const emit = defineEmits<{ navigate: [] }>();

const botAvatar = `${import.meta.env.BASE_URL}bots/A1.svg`;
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
const turn = ref<'working' | 'finished' | 'uncertain'>('finished');
const statusLabels = { recorded: 'Đã ghi', working: 'Đang xử lý', uncertain: 'Chưa xác nhận' };
const currentTurnStart = ref(-1);
const viewport = ref<HTMLElement | null>(null);
const composer = ref<HTMLTextAreaElement | null>(null);
const following = ref(true);
let expiredDuringSend = false;
const { messages, status, error, sendMessage, clearError, stop } = useChat({
  generateId: nanoid,
  onFinish: (event) => {
    turn.value = streamFinished(event) ? 'finished' : 'uncertain';
  },
  transport: new DefaultChatTransport({
    api: endpoint,
    fetch: async (request, init) => {
      const response = await session.fetchChat(request, init);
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
const disabled = computed(
  () =>
    busy.value || !!error.value || pending.value || unavailable.value || turn.value === 'uncertain',
);
const visibleMessages = computed(() =>
  messages.value
    .map((message, index) => ({ message, index }))
    .filter(({ message }) =>
      message.parts.some(
        (part) =>
          (part.type === 'text' && part.text.trim()) ||
          (isToolUIPart(part) && part.type === 'tool-createTransaction'),
      ),
    ),
);
const awaiting = computed(
  () =>
    (status.value === 'submitted' || status.value === 'streaming') &&
    !visibleMessages.value.some(
      ({ message, index }) => index > currentTurnStart.value && message.role === 'assistant',
    ),
);

function suggest(text: string) {
  input.value = text;
  composer.value?.focus();
  void nextTick(() => {
    composer.value?.setSelectionRange(text.length, text.length);
  });
}

function jumpToLatest() {
  following.value = true;
  void nextTick(() => {
    if (viewport.value) viewport.value.scrollTop = viewport.value.scrollHeight;
  });
}

function onScroll() {
  const element = viewport.value;
  if (element)
    following.value = element.scrollHeight - element.scrollTop - element.clientHeight <= 64;
}

watch(
  messages,
  () => {
    if (following.value) {
      void nextTick(() => {
        if (following.value && viewport.value)
          viewport.value.scrollTop = viewport.value.scrollHeight;
      });
    }
  },
  { deep: true, flush: 'post' },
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
    jumpToLatest();
  } catch {
    unavailable.value = true;
  } finally {
    loading.value = false;
  }
});

async function submit() {
  const text = input.value.trim();
  if (!text || disabled.value) return;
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
    currentTurnStart.value = messages.value.length;
    turn.value = 'working';
    jumpToLatest();
    await sendMessage({ text });
    if (expiredDuringSend) {
      conversationId.value = '';
      messages.value = [];
      currentTurnStart.value = -1;
      turn.value = 'finished';
      clearError();
      notice.value =
        'Hội thoại đã hết hạn hoặc không còn khả dụng. Hãy kiểm tra Thu chi trước khi bắt đầu lại.';
      expiredDuringSend = false;
    } else if (turn.value === 'working') {
      // A clean EOF without an explicit successful finish is not confirmation.
      turn.value = 'uncertain';
    }
  } catch {
    turn.value = 'uncertain';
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
  currentTurnStart.value = -1;
  turn.value = 'finished';
  clearError();
}
</script>

<template>
  <main class="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
    <header
      class="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center border-b px-3 pt-[env(safe-area-inset-top)] sm:pt-0"
    >
      <DrawerClose as-child>
        <Button type="button" variant="ghost" size="icon" class="size-11" aria-label="Đóng trợ lý">
          <ArrowLeftIcon aria-hidden="true" />
        </Button>
      </DrawerClose>
      <DrawerHandle class="flex h-11 w-24 touch-none items-center justify-center">
        <span class="h-1 w-12 rounded-full bg-muted-foreground/40" />
      </DrawerHandle>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        class="size-11 justify-self-end"
        aria-label="Bắt đầu hội thoại mới"
        :disabled="busy"
        @click="startNew"
      >
        <MessageCirclePlusIcon aria-hidden="true" />
      </Button>
    </header>
    <div class="relative min-h-0 flex-1">
      <section
        ref="viewport"
        aria-label="Hội thoại"
        tabindex="0"
        class="h-full overflow-y-auto overscroll-contain px-4 py-5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring sm:px-6"
        @scroll="onScroll"
      >
        <div
          v-if="loading && !messages.length"
          class="flex h-full items-center justify-center text-sm text-muted-foreground"
          role="status"
        >
          Đang tải hội thoại…
        </div>
        <Empty
          v-else-if="
            !visibleMessages.length &&
            !notice &&
            !pending &&
            !unavailable &&
            !error &&
            turn !== 'uncertain'
          "
          class="flex h-full justify-center border-0 px-2"
        >
          <EmptyHeader>
            <EmptyMedia>
              <img
                :src="botAvatar"
                alt=""
                width="64"
                height="64"
                class="size-16 rounded-2xl object-cover"
              />
            </EmptyMedia>
            <EmptyTitle class="text-xl font-semibold tracking-tight"
              >Ghi thu chi thật dễ dàng</EmptyTitle
            >
            <EmptyDescription
              >Cho mình biết loại giao dịch, số tiền và ngày bạn muốn ghi.</EmptyDescription
            >
          </EmptyHeader>
          <div class="mt-5 flex flex-wrap justify-center gap-2">
            <Button variant="outline" class="min-h-11" @click="suggest('Ghi khoản chi ')"
              >Ghi khoản chi</Button
            ><Button variant="outline" class="min-h-11" @click="suggest('Ghi khoản thu ')"
              >Ghi khoản thu</Button
            >
          </div>
        </Empty>
        <div v-else class="flex flex-col gap-5">
          <Message
            v-for="{ message, index } in visibleMessages"
            :key="message.id"
            :align="message.role === 'user' ? 'end' : 'start'"
          >
            <img
              v-if="message.role === 'assistant'"
              :src="botAvatar"
              alt=""
              width="32"
              height="32"
              class="size-8 shrink-0 rounded-xl object-cover"
            />
            <MessageContent>
              <span
                v-if="message.role === 'assistant'"
                class="text-xs font-medium text-muted-foreground"
                >Trợ lý Chupachi</span
              >
              <template
                v-for="(part, partIndex) in message.parts"
                :key="isToolUIPart(part) ? part.toolCallId : partIndex"
              >
                <Bubble
                  v-if="part.type === 'text' && part.text.trim()"
                  :variant="message.role === 'user' ? 'secondary' : 'ghost'"
                  :align="message.role === 'user' ? 'end' : 'start'"
                  class="max-w-[90%]"
                >
                  <BubbleContent
                    class="text-sm leading-relaxed [overflow-wrap:anywhere] break-words whitespace-pre-wrap"
                  >
                    {{ part.text
                    }}<span
                      v-if="
                        message.role === 'assistant' &&
                        index > currentTurnStart &&
                        turn === 'working' &&
                        status === 'streaming' &&
                        part.state === 'streaming' &&
                        partIndex === message.parts.length - 1
                      "
                      aria-hidden="true"
                      class="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-foreground align-middle motion-reduce:animate-none"
                    />
                  </BubbleContent>
                </Bubble>
                <Collapsible
                  v-else-if="isToolUIPart(part) && part.type === 'tool-createTransaction'"
                  class="w-full max-w-sm rounded-xl border bg-card"
                >
                  <CollapsibleTrigger
                    class="group flex min-h-14 w-full items-center gap-2 px-3 text-left"
                  >
                    <ReceiptTextIcon class="size-4 shrink-0" aria-hidden="true" /><span
                      class="min-w-0 flex-1 font-medium"
                      >Ghi giao dịch</span
                    >
                    <Badge variant="secondary">{{
                      statusLabels[
                        toolStatus(
                          part.state,
                          'output' in part ? part.output : undefined,
                          currentTurnStart >= 0 && index > currentTurnStart,
                          turn,
                        )
                      ]
                    }}</Badge>
                    <ChevronDownIcon
                      class="size-4 shrink-0 group-data-[state=open]:rotate-180 motion-safe:transition-transform"
                      aria-hidden="true"
                    />
                  </CollapsibleTrigger>
                  <CollapsibleContent
                    class="flex flex-col gap-2 border-t px-3 py-3 text-sm text-muted-foreground"
                  >
                    <p>
                      {{ toolFields(part.input).join(' · ') || 'Thông tin đang được chuẩn bị.' }}
                    </p>
                    <p
                      v-if="
                        toolStatus(
                          part.state,
                          'output' in part ? part.output : undefined,
                          currentTurnStart >= 0 && index > currentTurnStart,
                          turn,
                        ) === 'uncertain'
                      "
                    >
                      Hãy kiểm tra Thu chi trước khi thử lại.
                    </p>
                    <RouterLink
                      :to="{ name: 'transactions' }"
                      @click="emit('navigate')"
                      class="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-4"
                    >
                      Kiểm tra Thu chi</RouterLink
                    >
                  </CollapsibleContent>
                </Collapsible>
              </template>
            </MessageContent>
          </Message>
          <p
            v-if="awaiting"
            role="status"
            class="ml-10 text-sm text-muted-foreground motion-safe:animate-pulse"
          >
            Trợ lý đang chuẩn bị câu trả lời…
          </p>
        </div>
        <Alert
          v-if="notice || error || pending || unavailable || turn === 'uncertain'"
          class="mt-4 rounded-xl bg-muted/50 p-4"
        >
          <AlertDescription>
            <p>
              {{
                notice ||
                'Chưa thể hoàn tất hội thoại. Giao dịch có thể đã được ghi; hãy kiểm tra Thu chi trước khi thử lại.'
              }}
            </p>
            <RouterLink
              :to="{ name: 'transactions' }"
              @click="emit('navigate')"
              class="mt-2 inline-flex min-h-11 items-center font-medium underline underline-offset-4"
              >Kiểm tra Thu chi </RouterLink
            ><Button
              v-if="!notice"
              type="button"
              variant="outline"
              class="ml-3 min-h-11"
              :disabled="busy"
              @click="startNew"
              >Hội thoại mới</Button
            >
          </AlertDescription>
        </Alert>
      </section>
      <Button
        v-if="!following"
        type="button"
        variant="secondary"
        size="icon"
        class="absolute right-5 bottom-3 size-11 rounded-full shadow-md"
        aria-label="Đến tin nhắn mới nhất"
        @click="jumpToLatest"
      >
        <ArrowDownIcon aria-hidden="true" />
      </Button>
    </div>
    <form class="shrink-0 border-t bg-background px-4 py-3 sm:px-6" @submit.prevent="submit">
      <div
        class="flex items-end gap-2 rounded-2xl border bg-background p-2 focus-within:ring-2 focus-within:ring-ring"
      >
        <label for="chat-input" class="sr-only">Tin nhắn</label
        ><textarea
          id="chat-input"
          ref="composer"
          v-model="input"
          rows="2"
          maxlength="8000"
          :disabled="disabled"
          placeholder="Nhập khoản thu hoặc chi…"
          class="field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none overflow-y-auto bg-transparent px-2 py-2.5 text-base outline-none placeholder:text-muted-foreground disabled:opacity-50"
        /><Button
          type="submit"
          size="icon"
          class="size-11 shrink-0 rounded-xl"
          aria-label="Gửi tin nhắn"
          :disabled="disabled || !input.trim()"
        >
          <ArrowUpIcon aria-hidden="true" />
        </Button>
      </div>
      <p class="mt-2 text-center text-xs text-muted-foreground">
        Kiểm tra thông tin trước khi gửi.
      </p>
    </form>
  </main>
</template>
