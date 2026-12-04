<script setup lang="ts">
/**
 * A labelled control with its hint and its error. Give the control the
 * same `id` as `for`.
 */
import { cn } from '~/lib/utils'

const props = withDefaults(
  defineProps<{ label: string; for?: string; error?: string; hint?: string; class?: string }>(),
  { for: undefined, error: undefined, hint: undefined, class: '' }
)
</script>

<template>
  <div :class="cn('grid gap-1.5', props.class)">
    <label :for="props.for" class="text-sm font-medium">{{ label }}</label>
    <slot />
    <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
    <p v-else-if="hint" class="text-sm text-muted-foreground">{{ hint }}</p>
  </div>
</template>
