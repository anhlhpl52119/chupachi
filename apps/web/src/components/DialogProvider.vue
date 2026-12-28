<script setup lang="ts">
import { XIcon } from '@lucide/vue';
import {
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogPortal,
  AlertDialogRoot,
  AlertDialogTitle,
  DialogContent,
  DialogDescription,
  DialogPortal,
} from 'reka-ui';
import { onBeforeUnmount } from 'vue';

import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogOverlay, DialogTitle } from '@/components/ui/dialog';
import { useDialogStackInternal, useDialogState } from '@/composables/useDialog';

const { dialogs, dispose, zIndex } = useDialogState();
const { entries, close } = useDialogStackInternal();
onBeforeUnmount(dispose);
</script>

<template>
  <!-- Keep each kind's overlay alive while its stack is nonempty. -->
  <Dialog :open="dialogs.length > 0">
    <DialogPortal>
      <DialogOverlay
        :style="{ zIndex: dialogs.length ? zIndex(dialogs[dialogs.length - 1]!.id) - 1 : 50 }"
      />
    </DialogPortal>
  </Dialog>

  <!-- One ordered list keeps Reka's focus/dismissable layers in opening order across kinds. -->
  <template v-for="dialog in entries" :key="dialog.id">
    <Dialog v-if="dialog.kind === 'dialog'" :open="true" @update:open="!$event && close(dialog.id)">
      <DialogPortal>
        <DialogContent
          :aria-describedby="dialog.description ? undefined : null"
          :style="{ zIndex: zIndex(dialog.id), width: dialog.width }"
          class="fixed top-1/2 left-1/2 grid max-h-[calc(100dvh-2rem)] max-w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 gap-5 overflow-y-auto overscroll-contain rounded-xl bg-popover p-5 text-sm text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none sm:p-6"
          @close-auto-focus.prevent
        >
          <div class="flex flex-col gap-1.5 pr-8">
            <DialogTitle class="text-lg leading-tight font-semibold tracking-tight">{{
              dialog.title
            }}</DialogTitle>
            <DialogDescription
              v-if="dialog.description"
              class="text-sm leading-relaxed text-muted-foreground"
            >
              {{ dialog.description }}
            </DialogDescription>
          </div>
          <component :is="dialog.component" v-bind="dialog.props" />
          <DialogClose as-child>
            <Button variant="ghost" class="absolute top-2 right-2" size="icon-sm">
              <XIcon />
              <span class="sr-only">Đóng</span>
            </Button>
          </DialogClose>
        </DialogContent>
      </DialogPortal>
    </Dialog>
    <AlertDialogRoot v-else :open="true" @update:open="!$event && close(dialog.id, 'cancel')">
      <AlertDialogPortal>
        <AlertDialogContent
          :style="{ zIndex: zIndex(dialog.id), width: dialog.width }"
          class="fixed top-1/2 left-1/2 grid max-h-[calc(100dvh-2rem)] max-w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 gap-5 overflow-y-auto overscroll-contain rounded-xl bg-popover p-5 text-sm text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none sm:p-6"
          @close-auto-focus.prevent
        >
          <div class="flex flex-col gap-2">
            <AlertDialogTitle class="text-lg leading-tight font-semibold tracking-tight">{{
              dialog.title
            }}</AlertDialogTitle>
            <AlertDialogDescription class="leading-relaxed text-muted-foreground">{{
              dialog.description
            }}</AlertDialogDescription>
          </div>
          <div v-if="dialog.alert" class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AlertDialogCancel as-child>
              <Button
                :variant="dialog.alert.type === 'confirm' ? 'outline' : 'default'"
                @click="close(dialog.id, 'cancel')"
              >
                {{
                  dialog.alert.type === 'confirm'
                    ? (dialog.alert.cancelLabel ?? 'Hủy')
                    : (dialog.alert.closeLabel ?? 'Đóng')
                }}
              </Button>
            </AlertDialogCancel>
            <AlertDialogAction v-if="dialog.alert.type === 'confirm'" as-child>
              <Button
                :variant="dialog.alert.destructive ? 'destructive' : 'default'"
                @click="close(dialog.id, 'confirm')"
                >{{ dialog.alert.confirmLabel ?? 'Xác nhận' }}</Button
              >
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialogPortal>
    </AlertDialogRoot>
  </template>
</template>
