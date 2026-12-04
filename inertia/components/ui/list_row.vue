<script setup lang="ts">
/**
 * One row of a List. Pass `as` to make it a link (`:as="Link"`) or a
 * label; links and labels get a hover state.
 */
import { computed, type Component } from 'vue'
import { cn } from '~/lib/utils'

const props = withDefaults(defineProps<{ as?: string | Component; class?: string }>(), {
  as: 'div',
  class: '',
})
const interactive = computed(() => props.as !== 'div')
</script>

<template>
  <component
    :is="props.as"
    :class="
      cn(
        'flex min-h-14 items-center gap-3 px-4 py-3',
        interactive && 'cursor-pointer transition-colors hover:bg-muted/60',
        props.class
      )
    "
  >
    <slot />
  </component>
</template>
