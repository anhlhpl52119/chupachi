<script setup lang="ts">
import { computed } from 'vue';

import { formatAmount } from '@/lib/ledger';

const props = withDefaults(
  defineProps<{
    amount: string;
    type: 'income' | 'outcome';
    showSign?: boolean;
  }>(),
  {
    showSign: true,
  },
);

const sign = computed(() => {
  if (!props.showSign) return '';

  return props.type === 'income' ? '+' : '−';
});
</script>

<template>
  <span :class="type === 'income' ? 'text-success' : 'text-destructive'"
    >{{ sign }}{{ formatAmount(amount) }}</span
  >
</template>
