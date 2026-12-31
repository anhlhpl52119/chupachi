<script setup lang="ts">
import { BellIcon, MessageCircleIcon } from '@lucide/vue';
import { onUnmounted, useTemplateRef, watch } from 'vue';
import { useRoute } from 'vue-router';

import AppNavbar from '@/components/AppNavbar.vue';
import ChatPanel from '@/components/ChatPanel.vue';
import { Button } from '@/components/ui/button';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer';
import { useChatDrawer } from '@/composables/useChatDrawer';

const route = useRoute();
const { isOpen: chatOpen, close: closeChat } = useChatDrawer();
const chatDrawerContent = useTemplateRef('chatDrawerContent');
// Force-mount preserves an active chat, but Reka retains the dismissal offset.
watch(chatOpen, (open) => {
  if (open) chatDrawerContent.value?.resetSwipe();
});
watch(() => route.fullPath, closeChat);
onUnmounted(closeChat);
</script>

<template>
  <div class="min-h-dvh bg-background text-foreground">
    <header class="pt-[env(safe-area-inset-top)]">
      <div
        class="mx-auto flex min-h-8 max-w-5xl items-center justify-between gap-4 px-5 pr-[max(1.25rem,env(safe-area-inset-right))] pl-[max(1.25rem,env(safe-area-inset-left))] sm:px-8"
      >
        <h1 class="text-lg font-semibold tracking-tight">{{ route.meta.title ?? 'Chupachi' }}</h1>

        <Button
          variant="ghost"
          size="icon"
          class="min-h-11 min-w-11"
          aria-label="Thông báo"
          disabled
        >
          <BellIcon aria-hidden="true" />
        </Button>
      </div>
    </header>

    <div class="mx-auto max-w-5xl px-5 sm:px-8">
      <AppNavbar />
    </div>

    <div
      class="pr-[env(safe-area-inset-right)] pb-[calc(5rem+env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)] sm:pb-0"
    >
      <slot />
    </div>

    <AppNavbar mobile />

    <Drawer v-model:open="chatOpen">
      <DrawerTrigger as-child>
        <Button
          type="button"
          size="icon"
          class="fixed right-[max(1.25rem,env(safe-area-inset-right))] bottom-[calc(6rem+env(safe-area-inset-bottom))] size-14 rounded-full shadow-lg sm:bottom-6"
          aria-label="Mở trợ lý Chupachi"
        >
          <MessageCircleIcon aria-hidden="true" />
        </Button>
      </DrawerTrigger>
      <DrawerContent
        ref="chatDrawerContent"
        :style="{ display: chatOpen ? undefined : 'none' }"
        force-mount
        :show-handle="false"
        class="mx-auto h-dvh overflow-hidden pb-[env(safe-area-inset-bottom)] data-[swipe-direction=down]:mt-0 data-[swipe-direction=down]:max-h-dvh sm:h-[min(85dvh,48rem)] sm:max-w-2xl sm:data-[swipe-direction=down]:max-h-[85dvh]"
      >
        <DrawerTitle class="sr-only">Trợ lý Chupachi</DrawerTitle>
        <DrawerDescription class="sr-only">Cùng bạn ghi chép thu chi.</DrawerDescription>
        <ChatPanel @navigate="closeChat" />
      </DrawerContent>
    </Drawer>
  </div>
</template>
