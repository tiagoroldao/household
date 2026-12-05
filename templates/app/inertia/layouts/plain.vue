<script setup lang="ts">
/** A narrow page without navigation: errors and the like */
import { Box } from '@lucide/vue'
import FlashToasts from '~/components/flash_toasts.vue'
</script>

<template>
  <main class="mx-auto grid min-h-dvh max-w-sm content-center gap-6 px-4 py-10">
    <div class="flex items-center gap-2 text-xl font-semibold">
      <Box class="size-7 text-primary" /> Starter
    </div>
    <slot />
  </main>
  <FlashToasts />
</template>
