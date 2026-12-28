import { createSharedComposable, useColorMode } from '@vueuse/core';

export const useTheme = createSharedComposable(() => useColorMode({ storageKey: 'color-mode' }));
