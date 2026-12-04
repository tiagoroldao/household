<script setup lang="ts">
import { cn } from '~/lib/utils'

const props = withDefaults(defineProps<{ class?: string }>(), { class: '' })
</script>

<template>
  <div :class="cn('px-4 py-8 text-center text-sm text-muted-foreground', props.class)">
    <slot />
  </div>
</template>
