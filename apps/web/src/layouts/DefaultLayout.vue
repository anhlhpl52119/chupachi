<script setup lang="ts">
import { BellIcon } from '@lucide/vue';
import { useRoute } from 'vue-router';

import AppNavbar from '@/components/AppNavbar.vue';
import { Button } from '@/components/ui/button';

const route = useRoute();
</script>

<template>
  <div
    :class="
      route.name === 'chat'
        ? 'flex h-dvh flex-col overflow-hidden bg-background text-foreground'
        : 'min-h-dvh bg-background text-foreground'
    "
  >
    <header v-if="route.name !== 'chat'" class="pt-[env(safe-area-inset-top)]">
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
      :class="
        route.name === 'chat'
          ? 'flex min-h-0 flex-1 flex-col pt-[env(safe-area-inset-top)] sm:pt-0'
          : 'pr-[env(safe-area-inset-right)] pb-[calc(5rem+env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)] sm:pb-0'
      "
    >
      <slot />
    </div>

    <AppNavbar mobile :in-flow="route.name === 'chat'" />
  </div>
</template>
