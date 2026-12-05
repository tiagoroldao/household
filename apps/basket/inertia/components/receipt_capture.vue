<script setup lang="ts">
/**
 * Take or pick receipt photos and post them to `url` as `photos[]`,
 * compressed in the browser first. On a phone the camera opens directly.
 */
import { ref } from 'vue'
import { router } from '@inertiajs/vue3'
import { compressImage } from '~/lib/images'

const props = defineProps<{ url: string }>()
const input = ref<HTMLInputElement>()
const uploading = ref(false)

async function upload(event: Event) {
  const files = [...((event.target as HTMLInputElement).files ?? [])]
  if (!files.length) return
  uploading.value = true
  const photos = await Promise.all(files.map((f) => compressImage(f)))
  router.post(
    props.url,
    { photos },
    {
      forceFormData: true,
      onFinish: () => {
        uploading.value = false
        if (input.value) input.value.value = ''
      },
    }
  )
}
</script>

<template>
  <slot :open="() => input?.click()" :uploading="uploading" />
  <input
    ref="input"
    type="file"
    accept="image/*"
    capture="environment"
    multiple
    hidden
    @change="upload"
  />
</template>
