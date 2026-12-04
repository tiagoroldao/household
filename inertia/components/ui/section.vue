<script setup lang="ts">
/** A titled part of a page, with optional actions beside the title */
import { cn } from '~/lib/utils'

const props = withDefaults(defineProps<{ title?: string; class?: string }>(), {
  title: undefined,
  class: '',
})
</script>

<template>
  <section :class="cn('mt-8 grid gap-3', props.class)">
    <div v-if="title || $slots.actions" class="flex items-center justify-between gap-2">
      <h2 v-if="title" class="text-lg font-semibold">{{ title }}</h2>
      <div v-if="$slots.actions" class="flex items-center gap-2"><slot name="actions" /></div>
    </div>
    <slot />
  </section>
</template>
