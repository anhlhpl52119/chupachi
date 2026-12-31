import { createGlobalState } from '@vueuse/core';
import { ref } from 'vue';

export const useChatDrawer = createGlobalState(() => {
  const isOpen = ref(false);

  function open() {
    isOpen.value = true;
  }

  function close() {
    isOpen.value = false;
  }

  return { isOpen, open, close };
});
