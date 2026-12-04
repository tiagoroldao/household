<script setup lang="ts">
/** The server's flash messages (success, error), shown for a few seconds */
import { ref, watch } from 'vue'
import { usePage } from '@inertiajs/vue3'
import { CircleAlert, CircleCheck } from '@lucide/vue'

const page = usePage()
const message = ref<{ kind: 'success' | 'error'; text: string } | null>(null)
let timer: ReturnType<typeof setTimeout> | undefined

watch(
  () => page.flash,
  (flash) => {
    const text = flash?.error ?? flash?.success
    if (!text) return
    message.value = { kind: flash?.error ? 'error' : 'success', text }
    clearTimeout(timer)
    timer = setTimeout(() => (message.value = null), 4000)
  },
  { immediate: true }
)
</script>

<template>
  <Transition
    enter-from-class="-translate-y-4 opacity-0"
    leave-to-class="-translate-y-4 opacity-0"
    enter-active-class="transition"
    leave-active-class="transition"
  >
    <div
      v-if="message"
      role="status"
      class="fixed inset-x-4 top-4 z-50 mx-auto flex max-w-md items-center gap-2 rounded-lg border bg-card px-4 py-3 text-sm shadow-lg"
      @click="message = null"
    >
      <CircleAlert v-if="message.kind === 'error'" class="size-5 text-destructive" />
      <CircleCheck v-else class="size-5 text-success" />
      {{ message.text }}
    </div>
  </Transition>
</template>
