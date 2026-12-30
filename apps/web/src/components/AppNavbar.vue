<script setup lang="ts">
import {
  ArrowLeftRightIcon,
  HouseIcon,
  MessageCircleIcon,
  SettingsIcon,
  WalletIcon,
} from '@lucide/vue';
import { onBeforeUnmount } from 'vue';

import SettingsDialogContent from '@/components/SettingsDialogContent.vue';
import { Button } from '@/components/ui/button';
import { useDialog } from '@/composables/useDialog';

defineProps<{ mobile?: boolean; inFlow?: boolean }>();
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

const links = [
  { name: 'home', label: 'Trang chủ', icon: HouseIcon },
  { name: 'transactions', label: 'Thu chi', icon: ArrowLeftRightIcon },
  { name: 'ledgers', label: 'Sổ tài sản', icon: WalletIcon },
  { name: 'chat', label: 'Trợ lý', icon: MessageCircleIcon },
];
</script>

<template>
  <nav
    :aria-label="mobile ? 'Điều hướng trên điện thoại' : 'Điều hướng chính'"
    :class="
      mobile
        ? `${inFlow ? 'relative shrink-0' : 'fixed inset-x-0 bottom-0'} z-40 border-t bg-background pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] sm:hidden`
        : 'hidden sm:block'
    "
  >
    <div
      :class="
        mobile
          ? 'mx-auto grid max-w-md grid-cols-5 px-2 py-2'
          : 'flex items-center gap-1 text-sm font-medium'
      "
    >
      <RouterLink
        v-for="link in links"
        :key="link.name"
        :to="{ name: link.name }"
        :class="
          mobile
            ? 'flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-xs font-medium text-muted-foreground hover:bg-accent'
            : 'rounded-lg px-4 py-3 text-muted-foreground hover:bg-accent'
        "
        :active-class="link.name === 'home' ? '' : 'bg-secondary text-foreground'"
        exact-active-class="bg-secondary text-foreground"
      >
        <component :is="link.icon" v-if="mobile" class="size-5" aria-hidden="true" />
        {{ link.label }}
      </RouterLink>
      <Button
        type="button"
        variant="ghost"
        :class="
          mobile
            ? 'min-h-14 flex-col gap-1 rounded-xl text-xs text-muted-foreground hover:bg-accent'
            : 'min-h-11'
        "
        @click="openSettings"
      >
        <SettingsIcon :class="mobile ? 'size-5' : undefined" aria-hidden="true" />
        Cài đặt
      </Button>
    </div>
  </nav>
</template>
