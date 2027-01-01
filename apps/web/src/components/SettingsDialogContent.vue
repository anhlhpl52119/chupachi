<script setup lang="ts">
import { MonitorIcon, MoonIcon, SunIcon, UserRoundIcon } from '@lucide/vue';
import { useToggle } from '@vueuse/core';
import { AvatarFallback, AvatarImage, AvatarRoot } from 'reka-ui';
import { shallowRef } from 'vue';

import PushSettings from '@/components/PushSettings.vue';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useTheme } from '@/composables/useTheme';
import { session } from '@/lib/api';

const emit = defineEmits<{ loggedOut: [] }>();
const { store: colorMode } = useTheme();
const { isAuthenticated, currentUser } = session;
const [loggingOut, setLoggingOut] = useToggle();
const logoutError = shallowRef(false);

const modes = [
  { value: 'light', label: 'Sáng', icon: SunIcon },
  { value: 'dark', label: 'Tối', icon: MoonIcon },
  { value: 'auto', label: 'Theo hệ thống', icon: MonitorIcon },
] as const;

function selectMode(value: unknown) {
  if (value === 'light' || value === 'dark' || value === 'auto') colorMode.value = value;
}

async function logout() {
  if (loggingOut.value) return;

  setLoggingOut(true);
  logoutError.value = false;
  try {
    await session.logout();
    emit('loggedOut');
  } catch {
    logoutError.value = true;
  } finally {
    setLoggingOut(false);
  }
}
</script>

<template>
  <div class="flex flex-col gap-5 py-2">
    <div
      v-if="isAuthenticated && currentUser"
      class="flex items-center gap-3 rounded-xl bg-secondary p-4"
    >
      <AvatarRoot
        class="flex size-11 shrink-0 overflow-hidden rounded-full bg-background text-foreground"
      >
        <AvatarImage
          v-if="currentUser.avatar_url"
          :src="currentUser.avatar_url"
          alt=""
          class="size-full object-cover"
        />
        <AvatarFallback class="grid size-full place-items-center">
          <UserRoundIcon class="size-5" aria-hidden="true" />
        </AvatarFallback>
      </AvatarRoot>
      <div class="min-w-0">
        <p class="text-xs text-muted-foreground">Tài khoản</p>
        <p class="truncate font-medium">{{ currentUser.name }}</p>
      </div>
    </div>
    <div class="flex flex-col gap-2">
      <p class="text-sm font-medium">Giao diện</p>
      <ToggleGroup
        type="single"
        variant="outline"
        :spacing="1"
        aria-label="Chế độ giao diện"
        :model-value="colorMode"
        @update:model-value="selectMode"
      >
        <ToggleGroupItem
          v-for="mode in modes"
          :key="mode.value"
          :value="mode.value"
          class="min-h-11 flex-1"
        >
          <component :is="mode.icon" aria-hidden="true" data-icon="inline-start" />
          {{ mode.label }}
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
    <PushSettings v-if="isAuthenticated" />
    <p v-if="logoutError" role="alert" class="text-sm text-destructive">
      Không thể đăng xuất lúc này. Vui lòng thử lại.
    </p>
    <Button
      v-if="isAuthenticated"
      type="button"
      variant="outline"
      :disabled="loggingOut"
      class="min-h-11"
      @click="logout"
    >
      <Spinner v-if="loggingOut" data-icon="inline-start" aria-hidden="true" />
      {{ loggingOut ? 'Đang đăng xuất…' : 'Đăng xuất' }}
    </Button>
  </div>
</template>
