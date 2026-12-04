<script setup lang="ts">
/** A card holding rows (ListRow), separated by lines */
import { cn } from '~/lib/utils'

const props = withDefaults(defineProps<{ class?: string }>(), { class: '' })
</script>

<template>
  <div :class="cn('divide-y overflow-hidden rounded-lg border bg-card', props.class)">
    <slot />
  </div>
</template>
