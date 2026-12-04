<script setup lang="ts">
import { cn } from '~/lib/utils'

const props = withDefaults(defineProps<{ class?: string }>(), { class: '' })
const model = defineModel<boolean>()
</script>

<template>
  <input
    v-model="model"
    type="checkbox"
    :class="cn('size-5 shrink-0 cursor-pointer rounded accent-primary', props.class)"
  />
</template>
