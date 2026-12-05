<script setup lang="ts">
/** Sign-in, consent and errors: a narrow page without navigation */
import { House } from '@lucide/vue'
import { usePage } from '@inertiajs/vue3'
import FlashToasts from '~/components/flash_toasts.vue'

const page = usePage()
</script>

<template>
  <main class="mx-auto grid min-h-dvh max-w-sm content-center gap-6 px-4 py-10">
    <div class="flex items-center gap-2 text-xl font-semibold">
      <House class="size-7 text-primary" /> {{ page.props.household }}
    </div>
    <slot />
  </main>
  <FlashToasts />
</template>
