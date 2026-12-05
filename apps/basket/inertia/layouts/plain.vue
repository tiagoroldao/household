<script setup lang="ts">
import { ShoppingBasket } from '@lucide/vue'
import FlashToasts from '~/components/flash_toasts.vue'
</script>

<template>
  <main class="mx-auto grid min-h-dvh max-w-sm content-center gap-6 px-4 py-10">
    <div class="flex items-center gap-2 text-xl font-semibold">
      <ShoppingBasket class="size-7 text-primary" /> Basket
    </div>
    <slot />
  </main>
  <FlashToasts />
</template>
