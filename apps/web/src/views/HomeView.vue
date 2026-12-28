<script setup lang="ts">
import { useDocumentVisibility, whenever } from '@vueuse/core';
import { computed, onMounted, shallowRef } from 'vue';

import MoneyAmount from '@/components/MoneyAmount.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { transactions, type TransactionList } from '@/lib/api/transactions';
import { formatAmount, vietnamDates, vietnamWeek } from '@/lib/ledger';

const dates = shallowRef(vietnamDates());
const week = computed(() => vietnamWeek(dates.value.today));

const month = shallowRef<TransactionList>();
const weekly = shallowRef<TransactionList>();
const loading = shallowRef(true);
const error = shallowRef(false);
const visibility = useDocumentVisibility();
let requestId = 0;

const bars = computed(() => {
  const amounts = week.value.map(({ date }) =>
    (weekly.value?.items ?? []).reduce(
      (sum, item) =>
        item.type === 'outcome' && item.transactionDate === date ? sum + BigInt(item.amount) : sum,
      0n,
    ),
  );
  const max = amounts.reduce((highest, amount) => (amount > highest ? amount : highest), 0n);
  return week.value.map((day, index) => {
    const amount = amounts[index] ?? 0n;
    return {
      ...day,
      amount,
      height: max ? Number((amount * 100n) / max) : 0,
      highest: amount > 0n && amount === max,
    };
  });
});

async function loadOverview() {
  const currentRequest = ++requestId;
  dates.value = vietnamDates();
  const currentDates = dates.value;
  const currentWeek = week.value;
  loading.value = true;
  error.value = false;
  try {
    const [monthResult, weekResult] = await Promise.all([
      transactions.list({ from: currentDates.from, to: currentDates.to }),
      transactions.list({ from: currentWeek[0]!.date, to: currentWeek[6]!.date }),
    ]);
    if (currentRequest !== requestId) return;
    month.value = monthResult;
    weekly.value = weekResult;
  } catch {
    if (currentRequest === requestId) error.value = true;
  } finally {
    if (currentRequest === requestId) loading.value = false;
  }
}

onMounted(loadOverview);
whenever(
  () => visibility.value === 'visible' && vietnamDates().today !== dates.value.today,
  loadOverview,
);
</script>

<template>
  <main class="mx-auto flex max-w-5xl flex-col px-5 pt-4 pb-10 sm:px-8 sm:pt-6">
    <p v-if="loading" role="status" class="py-8 text-sm text-muted-foreground">
      Đang tải tổng quan...
    </p>
    <Alert v-else-if="error" variant="destructive" class="my-8">
      <AlertDescription>Không thể tải tổng quan thu chi.</AlertDescription>
      <Button
        type="button"
        variant="outline"
        class="mt-2 min-h-11 justify-self-start"
        @click="loadOverview"
      >
        Thử lại
      </Button>
    </Alert>
    <template v-else-if="month">
      <section aria-label="Tổng quan tháng">
        <div class="grid grid-cols-2 gap-4">
          <div>
            <p class="text-muted-foreground">Thu nhập</p>
            <p class="mt-1 font-medium">
              <MoneyAmount :amount="month.totals.income" type="income" />
            </p>
          </div>
          <div>
            <p class="text-muted-foreground">Chi tiêu</p>
            <p class="mt-1 font-medium">
              <MoneyAmount :amount="month.totals.outcome" type="outcome" />
            </p>
          </div>
        </div>
      </section>

      <Separator class="my-4" />

      <section aria-labelledby="weekly-title">
        <h2 id="weekly-title" class="text-xl font-semibold">Chi tiêu tuần này</h2>
        <p v-if="!bars.some((bar) => bar.amount > 0n)" class="mt-4 text-sm text-muted-foreground">
          Chưa có khoản chi nào trong tuần này.
        </p>
        <ul class="mt-6 grid grid-cols-7 gap-2 sm:gap-5" aria-label="Chi tiêu theo ngày trong tuần">
          <li
            v-for="bar in bars"
            :key="bar.date"
            class="flex min-w-0 flex-col items-center gap-2"
            :aria-label="`${bar.label}: ${formatAmount(String(bar.amount))}`"
          >
            <div class="flex h-36 w-full items-end justify-center sm:h-48" aria-hidden="true">
              <div
                class="w-full max-w-10 rounded-lg"
                :class="bar.highest ? 'bg-chart-2' : 'bg-chart-1'"
                :style="{
                  height: `${bar.height}%`,
                  minHeight: bar.amount > 0n ? '2px' : undefined,
                }"
              />
            </div>
            <span class="text-sm font-medium">{{ bar.label }}</span>
          </li>
        </ul>
      </section>

      <Separator class="my-4" />

      <RouterLink
        :to="{ name: 'transactions' }"
        class="mt-6 inline-flex min-h-11 items-center self-start text-sm font-medium underline underline-offset-4"
        >Xem sổ thu chi →</RouterLink
      >
    </template>
  </main>
</template>
