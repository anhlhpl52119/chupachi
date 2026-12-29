<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, shallowRef } from 'vue';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useDialog } from '@/composables/useDialog';
import { ledgers, type Ledger, type Movement, type MovementInput } from '@/lib/api/ledgers';
import { transactions, type NamedItem } from '@/lib/api/transactions';
import { vietnamDates } from '@/lib/ledger';
import { movementError } from '@/lib/ledger-movement';

const { showAlert } = useDialog();
const items = shallowRef<Ledger[]>([]);
const selectedId = ref<number | null>(null);
const selected = computed(() => items.value.find((item) => item.id === selectedId.value));
const movements = shallowRef<Movement[]>([]);
const labels = shallowRef<NamedItem[]>([]);
const users = shallowRef<NamedItem[]>([]);
const loading = ref(false);
const busy = ref(false);
const error = ref('');
const metadataError = ref(false);
const editor = ref<'create' | 'rename' | 'movement' | null>(null);
const editorForm = ref<HTMLFormElement | null>(null);
let editorOpener: HTMLElement | null = null;

function showEditor(kind: NonNullable<typeof editor.value>) {
  editorOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  editor.value = kind;
  void nextTick(() => {
    editorForm.value?.scrollIntoView({ block: 'start' });
    editorForm.value?.focus({ preventScroll: true });
  });
}

function cancelEditor() {
  editor.value = null;
  error.value = '';
  void nextTick(() => editorOpener?.isConnected && editorOpener.focus());
}

function editorError(value: string) {
  error.value = value;
  void nextTick(() => {
    editorForm.value?.scrollIntoView({ block: 'start' });
    editorForm.value?.focus({ preventScroll: true });
  });
}

const editing = shallowRef<Movement | null>(null);
const ledgerForm = reactive({
  name: '',
  type: 'saving' as Ledger['type'],
  unit: 'CASH' as Ledger['unit'],
});
const form = reactive<MovementInput>({
  direction: 'increase',
  isOpening: false,
  quantity: '',
  amount: '',
  transactionDate: vietnamDates().today,
  note: null,
  labelIds: [],
});
const selectClass = 'min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm';
const note = computed({
  get: () => form.note ?? '',
  set: (value: string) => {
    form.note = value;
  },
});
let loadVersion = 0;

function message(cause: unknown) {
  return cause instanceof Error ? cause.message : 'Đã xảy ra lỗi. Vui lòng thử lại.';
}

async function load() {
  const version = ++loadVersion;
  loading.value = true;
  error.value = '';
  try {
    const [list, movementList] = await Promise.all([
      ledgers.list(),
      selectedId.value ? ledgers.movements(selectedId.value) : Promise.resolve({ items: [] }),
    ]);
    if (version !== loadVersion) return;
    items.value = list.items;
    movements.value = movementList.items;
    if (selectedId.value && !list.items.some((item) => item.id === selectedId.value))
      selectedId.value = null;
  } catch (cause) {
    if (version === loadVersion) error.value = message(cause);
  } finally {
    if (version === loadVersion) loading.value = false;
  }
}

onMounted(() => {
  void load();
  void transactions
    .labels()
    .then((result) => {
      labels.value = result.items;
    })
    .catch(() => {
      metadataError.value = true;
    });
  void transactions
    .users()
    .then((result) => {
      users.value = result.items;
    })
    .catch(() => {
      metadataError.value = true;
    });
});

function select(id: number | null) {
  selectedId.value = id;
  editor.value = null;
  void load();
}

function startLedger(rename = false) {
  ledgerForm.name = rename ? (selected.value?.name ?? '') : '';
  ledgerForm.type = 'saving';
  ledgerForm.unit = 'CASH';
  error.value = '';
  showEditor(rename ? 'rename' : 'create');
}

function startMovement(item?: Movement) {
  editing.value = item ?? null;
  Object.assign(
    form,
    item
      ? {
          userId: item.userId,
          direction: item.direction,
          isOpening: item.isOpening,
          quantity: item.quantity,
          amount: item.amount,
          transactionDate: item.transactionDate,
          note: item.note,
          labelIds: [...item.labelIds],
        }
      : {
          userId: undefined,
          direction: 'increase',
          isOpening: false,
          quantity: '',
          amount: '',
          transactionDate: vietnamDates().today,
          note: null,
          labelIds: [],
        },
  );
  error.value = '';
  showEditor('movement');
}

async function saveLedger() {
  if (!ledgerForm.name.trim()) {
    editorError('Vui lòng nhập tên sổ.');
    return;
  }
  busy.value = true;
  error.value = '';
  try {
    if (editor.value === 'rename' && selectedId.value)
      await ledgers.rename(selectedId.value, ledgerForm.name.trim());
    else {
      const created = await ledgers.create({ ...ledgerForm, name: ledgerForm.name.trim() });
      selectedId.value = created.id;
    }
    editor.value = null;
    await load();
  } catch (cause) {
    editorError(message(cause));
  } finally {
    busy.value = false;
  }
}

async function saveMovement() {
  if (!selected.value) return;
  const validation = movementError(
    form,
    selected.value.unit,
    movements.value.some((m) => m.isOpening && m.id !== editing.value?.id),
  );
  if (validation) {
    editorError(validation);
    return;
  }
  busy.value = true;
  error.value = '';
  try {
    const body = { ...form, note: form.note?.trim() || null };
    if (editing.value) await ledgers.updateMovement(selected.value.id, editing.value.id, body);
    else await ledgers.createMovement(selected.value.id, body);
    editor.value = null;
    await load();
  } catch (cause) {
    editorError(message(cause));
  } finally {
    busy.value = false;
  }
}

function confirmDelete(item?: Movement) {
  if (!selected.value) return;
  const id = selected.value.id;
  showAlert({
    type: 'confirm',
    title: item ? 'Xóa giao dịch?' : 'Xóa sổ?',
    description: item
      ? 'Giao dịch thu chi liên kết cũng sẽ bị xóa. Không thể hoàn tác.'
      : 'Chỉ có thể xóa sổ chưa có giao dịch. Không thể hoàn tác.',
    destructive: true,
    confirmLabel: 'Xóa',
    cancelLabel: 'Hủy',
    onConfirm: () => {
      void (async () => {
        busy.value = true;
        error.value = '';
        try {
          if (item) await ledgers.deleteMovement(id, item.id);
          else {
            await ledgers.delete(id);
            selectedId.value = null;
          }
          await load();
        } catch (cause) {
          error.value = message(cause);
        } finally {
          busy.value = false;
        }
      })();
    },
  });
}
</script>

<template>
  <main class="mx-auto max-w-5xl space-y-4 px-5 pt-4 pb-10 sm:px-8">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <Button v-if="selected" variant="outline" class="min-h-11" @click="select(null)"
        >← Danh sách sổ</Button
      >
      <h2 class="text-lg font-semibold">{{ selected?.name || 'Sổ tài sản' }}</h2>
      <Button v-if="!selected" class="min-h-11" @click="startLedger()">Tạo sổ</Button>
    </div>
    <Alert v-if="error && !editor" variant="destructive" role="alert"
      ><AlertDescription>{{ error }}</AlertDescription
      ><Button v-if="!editor" variant="outline" class="mt-2 min-h-11" @click="load"
        >Thử lại</Button
      ></Alert
    >
    <Alert v-if="metadataError"
      ><AlertDescription
        >Không tải được danh sách người dùng hoặc nhãn. Tải lại trang để thử lại.</AlertDescription
      ></Alert
    >
    <form
      ref="editorForm"
      tabindex="-1"
      v-if="editor === 'create' || editor === 'rename'"
      class="space-y-3 rounded-lg border bg-card p-4"
      @submit.prevent="saveLedger"
    >
      <h3 class="font-semibold">{{ editor === 'create' ? 'Tạo sổ' : 'Đổi tên sổ' }}</h3>
      <Alert v-if="error" variant="destructive" role="alert"
        ><AlertDescription>{{ error }}</AlertDescription></Alert
      ><label class="block space-y-1 text-sm"
        >Tên sổ<Input v-model="ledgerForm.name" required class="min-h-11" /></label
      ><template v-if="editor === 'create'"
        ><label class="block space-y-1 text-sm"
          >Loại sổ<select v-model="ledgerForm.type" :class="selectClass">
            <option value="saving">Tiết kiệm</option>
            <option value="investment">Đầu tư</option>
          </select></label
        ><label class="block space-y-1 text-sm"
          >Đơn vị<select v-model="ledgerForm.unit" :class="selectClass">
            <option value="CASH">Tiền mặt (VND)</option>
            <option value="GOLD">Vàng</option>
          </select></label
        ></template
      >
      <div class="flex gap-2">
        <Button class="min-h-11" :disabled="busy">Lưu</Button
        ><Button type="button" variant="outline" class="min-h-11" @click="cancelEditor">Hủy</Button>
      </div>
    </form>
    <form
      ref="editorForm"
      tabindex="-1"
      v-if="editor === 'movement' && selected"
      class="space-y-3 rounded-lg border bg-card p-4"
      @submit.prevent="saveMovement"
    >
      <h3 class="font-semibold">{{ editing ? 'Sửa giao dịch' : 'Thêm giao dịch' }}</h3>
      <Alert v-if="error" variant="destructive" role="alert"
        ><AlertDescription>{{ error }}</AlertDescription></Alert
      ><Alert v-if="metadataError"
        ><AlertDescription
          >Không tải được danh sách người dùng hoặc nhãn. Tải lại trang để thử
          lại.</AlertDescription
        ></Alert
      ><label class="flex min-h-11 items-center gap-2 text-sm"
        ><input v-model="form.isOpening" type="checkbox" class="size-5" /> Số dư đầu kỳ</label
      >
      <p class="text-xs text-muted-foreground">
        Số dư đầu kỳ là tăng tài sản với giá trị tiền bằng 0; mỗi sổ chỉ có một.
      </p>
      <label class="block space-y-1 text-sm"
        >Chiều tài sản<select v-model="form.direction" :class="selectClass">
          <option value="increase">Tăng (chi tiền)</option>
          <option value="decrease">Giảm (thu tiền)</option>
        </select></label
      ><label class="block space-y-1 text-sm"
        >Số lượng ({{ selected.unit === 'CASH' ? 'VND' : 'vàng' }})<Input
          v-model="form.quantity"
          inputmode="decimal"
          required
          class="min-h-11" /></label
      ><label class="block space-y-1 text-sm"
        >Số tiền thu/chi (VND)<Input
          v-model="form.amount"
          inputmode="numeric"
          required
          class="min-h-11"
      /></label>
      <p class="text-xs text-muted-foreground">
        {{
          selected.unit === 'CASH'
            ? 'Tiền mặt thông thường: số lượng bằng số tiền. Số dư đầu kỳ: số tiền bằng 0.'
            : 'Giá trị vàng có thể bằng 0, ví dụ được tặng.'
        }}
      </p>
      <label class="block space-y-1 text-sm"
        >Ngày<Input v-model="form.transactionDate" type="date" required class="min-h-11" /></label
      ><label v-if="users.length" class="block space-y-1 text-sm"
        >Người dùng<select v-model="form.userId" :class="selectClass">
          <option :value="undefined">Người hiện tại</option>
          <option v-for="user in users" :key="user.id" :value="user.id">{{ user.name }}</option>
        </select></label
      >
      <fieldset v-if="labels.length">
        <legend class="text-sm">Nhãn</legend>
        <label
          v-for="label in labels"
          :key="label.id"
          class="flex min-h-11 items-center gap-2 text-sm"
          ><input v-model="form.labelIds" type="checkbox" :value="label.id" class="size-5" />{{
            label.name
          }}</label
        >
      </fieldset>
      <label class="block space-y-1 text-sm"
        >Ghi chú<Input v-model="note" class="min-h-11"
      /></label>
      <div class="flex gap-2">
        <Button class="min-h-11" :disabled="busy || metadataError">Lưu</Button
        ><Button type="button" variant="outline" class="min-h-11" @click="cancelEditor">Hủy</Button>
      </div>
    </form>
    <p v-if="loading" role="status" class="text-sm text-muted-foreground">Đang tải...</p>
    <template v-if="!loading">
      <template v-if="!selected">
        <p v-if="!items.length" class="text-sm text-muted-foreground">
          Chưa có sổ tiết kiệm hoặc đầu tư.
        </p>
        <ul v-else class="space-y-2">
          <li v-for="item in items" :key="item.id">
            <button
              class="min-h-16 w-full rounded-lg border bg-card p-4 text-left hover:bg-accent"
              @click="select(item.id)"
            >
              <span class="block font-medium">{{ item.name }}</span
              ><span class="text-sm text-muted-foreground"
                >{{ item.type === 'saving' ? 'Tiết kiệm' : 'Đầu tư' }} · {{ item.balance }}
                {{ item.unit === 'CASH' ? 'VND' : 'vàng' }}</span
              >
            </button>
          </li>
        </ul>
      </template>
      <template v-else>
        <section class="rounded-lg border bg-card p-4">
          <p class="text-sm text-muted-foreground">
            Số dư · {{ selected.type === 'saving' ? 'Tiết kiệm' : 'Đầu tư' }}
          </p>
          <p class="text-xl font-semibold tabular-nums">
            {{ selected.balance }} {{ selected.unit === 'CASH' ? 'VND' : 'vàng' }}
          </p>
          <p class="text-xs text-muted-foreground">Số dư có thể âm; không phải lãi hoặc lỗ.</p>
          <div class="mt-3 flex flex-wrap gap-2">
            <Button variant="outline" class="min-h-11" @click="startLedger(true)">Đổi tên</Button
            ><Button
              variant="outline"
              class="min-h-11"
              :disabled="busy || movements.length > 0"
              @click="confirmDelete()"
              >Xóa sổ</Button
            >
          </div>
          <p v-if="movements.length" class="mt-2 text-xs text-muted-foreground">
            Xóa tất cả giao dịch trước khi xóa sổ.
          </p>
        </section>
        <div class="flex items-center justify-between gap-2">
          <h3 class="font-semibold">Giao dịch tài sản</h3>
          <Button class="min-h-11" @click="startMovement()">Thêm giao dịch</Button>
        </div>
        <p v-if="!movements.length" class="text-sm text-muted-foreground">
          Chưa có giao dịch. Có thể thêm số dư đầu kỳ hoặc giao dịch mới.
        </p>
        <ul v-else class="space-y-2">
          <li v-for="item in movements" :key="item.id" class="rounded-lg border bg-card p-4">
            <div class="flex justify-between gap-2">
              <div>
                <p class="font-medium">
                  <template v-if="item.isOpening">Số dư đầu kỳ</template>
                  <template v-else-if="item.direction === 'increase'">Tăng tài sản</template>
                  <template v-else>Giảm tài sản</template>
                  · {{ item.quantity }} {{ selected.unit === 'CASH' ? 'VND' : 'vàng' }}
                </p>
                <p class="text-sm text-muted-foreground">
                  {{ item.transactionDate }} · {{ item.amount }} VND
                  {{ item.direction === 'increase' ? 'chi' : 'thu' }}
                </p>
                <p v-if="item.note" class="text-sm">{{ item.note }}</p>
              </div>
            </div>
            <div class="mt-2 flex gap-2">
              <Button variant="outline" class="min-h-11" @click="startMovement(item)">Sửa</Button
              ><Button
                variant="outline"
                class="min-h-11"
                :disabled="busy"
                @click="confirmDelete(item)"
                >Xóa</Button
              >
            </div>
          </li>
        </ul>
      </template>
    </template>
  </main>
</template>
