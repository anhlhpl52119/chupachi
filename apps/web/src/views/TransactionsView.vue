<script setup lang="ts">
import { useAsyncState } from '@vueuse/core';
import dayjs from 'dayjs';
import { computed, shallowRef } from 'vue';

import MoneyAmount from '@/components/MoneyAmount.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { transactions, type Transaction } from '@/lib/api/transactions';
import { vietnamDates } from '@/lib/ledger';

const month = shallowRef(dayjs(vietnamDates().from));
const { state, isLoading, error, executeImmediate } = useAsyncState(
  async () => {
    const [result, users] = await Promise.all([
      transactions.list({
        from: month.value.startOf('month').format('YYYY-MM-DD'),
        to: month.value.endOf('month').format('YYYY-MM-DD'),
      }),
      transactions.users().catch(() => ({ items: [] })),
    ]);
    return { items: result.items, users: users.items };
  },
  { items: [] as Transaction[], users: [] as { id: number; name: string }[] },
);

const groups = computed(() => {
  const sorted = [...state.value.items].sort(
    (a, b) => b.transactionDate.localeCompare(a.transactionDate) || b.id - a.id,
  );
  const byDate = new Map<string, Transaction[]>();
  for (const item of sorted) {
    const items = byDate.get(item.transactionDate) ?? [];
    items.push(item);
    byDate.set(item.transactionDate, items);
  }
  return [...byDate].map(([date, items]) => ({
    date,
    items,
    income: items
      .reduce((total, item) => total + (item.type === 'income' ? BigInt(item.amount) : 0n), 0n)
      .toString(),
    outcome: items
      .reduce((total, item) => total + (item.type === 'outcome' ? BigInt(item.amount) : 0n), 0n)
      .toString(),
  }));
});

function userName(userId: number) {
  return state.value.users.find((user) => user.id === userId)?.name || 'Người dùng';
}
</script>

<template>
  <main class="mx-auto flex max-w-5xl flex-col px-5 pt-4 pb-10 sm:px-8 sm:pt-6">
    <p v-if="isLoading" role="status" class="py-8 text-sm text-muted-foreground">
      Đang tải giao dịch...
    </p>
    <Alert v-else-if="error" variant="destructive">
      <AlertDescription>Không thể tải giao dịch.</AlertDescription>
      <Button variant="outline" class="mt-2 min-h-11 justify-self-start" @click="executeImmediate()"
        >Thử lại</Button
      >
    </Alert>
    <p v-else-if="!groups.length" class="py-8 text-sm text-muted-foreground">
      Chưa có giao dịch trong tháng này.
    </p>
    <div v-else class="space-y-4">
      <section
        v-for="group in groups"
        :key="group.date"
        :aria-label="`Ngày ${dayjs(group.date).format('DD/MM/YYYY')}`"
      >
        <div class="mb-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
          <h2 class="text-muted-foreground">
            {{ dayjs(group.date).format('DD/MM/YYYY') }}
          </h2>

          <p>
            <MoneyAmount :amount="group.income" type="income" />
            <span class="mx-1">/</span>
            <MoneyAmount :amount="group.outcome" type="outcome" />
          </p>
        </div>
        <ul class="divide-y divide-border rounded-lg border border-border bg-card">
          <li v-for="item in group.items" :key="item.id" class="flex items-center gap-3 px-3 py-2">
            <span
              class="flex size-4 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground"
              :title="userName(item.userId)"
              :aria-label="userName(item.userId)"
            >
              {{ userName(item.userId).trim().charAt(0).toLocaleUpperCase('vi-VN') }}
            </span>
            <div class="min-w-0 flex-1">
              <MoneyAmount
                :amount="item.amount"
                :type="item.type"
                class="text-sm font-semibold tabular-nums"
              />
              <p class="truncate text-xs text-muted-foreground">
                {{ item.note || 'Không có ghi chú' }}
              </p>
              <RouterLink
                v-if="item.ledgerId !== null && item.ledgerId !== undefined"
                :to="{ name: 'ledgers' }"
                class="inline-flex min-h-11 items-center text-xs underline"
                >Giao dịch sổ tài sản · sửa trong sổ</RouterLink
              >
            </div>
          </li>
        </ul>
      </section>
    </div>
  </main>
</template>
