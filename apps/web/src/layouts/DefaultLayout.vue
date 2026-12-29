<script setup lang="ts">
import { ArrowLeftRightIcon, BellIcon, HouseIcon, SettingsIcon, WalletIcon } from '@lucide/vue';
import { onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';

import SettingsDialogContent from '@/components/SettingsDialogContent.vue';
import { Button } from '@/components/ui/button';
import { useDialog } from '@/composables/useDialog';

const route = useRoute();
const { showDialog } = useDialog();
let settingsDialog: { close: () => void } | undefined;

function openSettings() {
  if (settingsDialog) return;
  settingsDialog = showDialog({
    component: SettingsDialogContent,
    title: 'Cài đặt',
    description: 'Quản lý tài khoản và giao diện của bạn.',
    props: { onLoggedOut: () => settingsDialog?.close() },
    onClose: () => {
      settingsDialog = undefined;
    },
  });
}

onBeforeUnmount(() => settingsDialog?.close());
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
      <nav
        aria-label="Điều hướng chính"
        class="hidden items-center gap-1 text-sm font-medium sm:flex"
      >
        <RouterLink
          :to="{ name: 'home' }"
          class="rounded-lg px-4 py-3 text-muted-foreground hover:bg-accent"
          exact-active-class="bg-secondary text-foreground"
          >Trang chủ</RouterLink
        >
        <RouterLink
          :to="{ name: 'transactions' }"
          class="rounded-lg px-4 py-3 text-muted-foreground hover:bg-accent"
          active-class="bg-secondary text-foreground"
          >Thu chi</RouterLink
        >
        <RouterLink
          :to="{ name: 'ledgers' }"
          class="rounded-lg px-4 py-3 text-muted-foreground hover:bg-accent"
          active-class="bg-secondary text-foreground"
          >Sổ tài sản</RouterLink
        >
        <Button variant="ghost" class="min-h-11" @click="openSettings">
          <SettingsIcon aria-hidden="true" />
          Cài đặt
        </Button>
      </nav>
    </div>

    <div
      class="pr-[env(safe-area-inset-right)] pb-[calc(5rem+env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)] sm:pb-0"
    >
      <slot />
    </div>

    <nav
      aria-label="Điều hướng trên điện thoại"
      class="fixed inset-x-0 bottom-0 z-40 border-t bg-background pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] sm:hidden"
    >
      <div class="mx-auto grid max-w-md grid-cols-4 px-4 py-2">
        <RouterLink
          :to="{ name: 'home' }"
          class="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-xs font-medium text-muted-foreground hover:bg-accent"
          exact-active-class="bg-secondary text-foreground"
        >
          <HouseIcon class="size-5" aria-hidden="true" />
          Trang chủ
        </RouterLink>
        <RouterLink
          :to="{ name: 'transactions' }"
          class="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-xs font-medium text-muted-foreground hover:bg-accent"
          active-class="bg-secondary text-foreground"
        >
          <ArrowLeftRightIcon class="size-5" aria-hidden="true" />
          Thu chi
        </RouterLink>
        <RouterLink
          :to="{ name: 'ledgers' }"
          class="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-xs font-medium text-muted-foreground hover:bg-accent"
          active-class="bg-secondary text-foreground"
        >
          <WalletIcon class="size-5" aria-hidden="true" />
          Sổ tài sản
        </RouterLink>
        <Button
          type="button"
          variant="ghost"
          class="min-h-14 flex-col gap-1 rounded-xl text-xs text-muted-foreground hover:bg-accent"
          @click="openSettings"
        >
          <SettingsIcon class="size-5" aria-hidden="true" />
          Cài đặt
        </Button>
      </div>
    </nav>
  </div>
</template>
