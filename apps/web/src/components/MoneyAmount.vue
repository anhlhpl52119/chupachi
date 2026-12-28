<script setup lang="ts">
import { formatAmount } from '@/lib/ledger';

withDefaults(
  defineProps<{
    amount: string;
    type: 'income' | 'outcome';
    showSign?: boolean;
  }>(),
  {
    showSign: true,
  },
);
</script>

<template>
  <span :class="type === 'income' ? 'text-success' : 'text-destructive'"
    >{{ showSign ? (type === 'income' ? '+' : '−') : '' }}{{ formatAmount(amount) }}</span
  >
</template>
