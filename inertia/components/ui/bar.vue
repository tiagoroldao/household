<script setup lang="ts">
/** A horizontal bar showing `value` as a share of `max` */
import { computed } from 'vue'
import { cn } from '~/lib/utils'

const props = withDefaults(defineProps<{ value: number; max: number; class?: string }>(), {
  class: '',
})
const width = computed(
  () => `${Math.max(2, Math.min(100, (props.value / (props.max || 1)) * 100))}%`
)
</script>

<template>
  <div class="h-2 w-full overflow-hidden rounded-full bg-muted">
    <div :class="cn('h-full rounded-full bg-primary', props.class)" :style="{ width }" />
  </div>
</template>
