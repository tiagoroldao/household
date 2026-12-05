<script setup lang="ts">
/** A secret the server shows once (a personal token, an app's client secret) */
import { ref, watch } from 'vue'
import { usePage } from '@inertiajs/vue3'
import { Copy, KeyRound } from '@lucide/vue'
import Button from '@household/ui/components/button.vue'
import Card from '@household/ui/components/card.vue'

const page = usePage()
const secret = ref<{ label: string; value: string } | null>(null)
const copied = ref(false)

watch(
  () => page.flash?.secret,
  (value) => {
    if (value) {
      secret.value = value
      copied.value = false
    }
  },
  { immediate: true }
)

async function copy() {
  await navigator.clipboard.writeText(secret.value!.value)
  copied.value = true
}
</script>

<template>
  <Card v-if="secret" class="mb-6 grid grid-cols-1 gap-2 border-primary">
    <div class="flex items-start gap-2 font-medium">
      <KeyRound class="mt-1 size-4 shrink-0" />
      <span class="min-w-0 break-words">{{ secret.label }}</span>
    </div>
    <p class="text-sm text-muted-foreground">Copy it now: it won't be shown again.</p>
    <div class="flex items-start gap-2">
      <code
        class="min-w-0 flex-1 rounded bg-muted px-2 py-1 font-mono text-sm break-all select-all"
        >{{ secret.value }}</code
      >
      <Button variant="outline" size="sm" class="shrink-0" @click="copy"
        ><Copy /> {{ copied ? 'Copied' : 'Copy' }}</Button
      >
    </div>
    <Button variant="ghost" size="sm" class="w-fit" @click="secret = null">Done</Button>
  </Card>
</template>
