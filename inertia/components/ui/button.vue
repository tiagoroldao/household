<script setup lang="ts">
/**
 * A button, or anything that looks like one: pass `as` to render a link
 * (`:as="Link" route="trips.show" :params="{ id }"`) or another element.
 */
import type { Component } from 'vue'
import { cn } from '~/lib/utils'
import { buttonVariants, type ButtonVariants } from './variants'

const props = withDefaults(
  defineProps<{
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
    as?: string | Component
    class?: string
  }>(),
  { variant: 'default', size: 'default', as: 'button', class: '' }
)
</script>

<template>
  <component :is="props.as" :class="cn(buttonVariants({ variant, size }), props.class)">
    <slot />
  </component>
</template>
