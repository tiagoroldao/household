<script setup lang="ts">
import { cn } from '~/lib/utils'
import { badgeVariants, type BadgeVariants } from './variants'

const props = withDefaults(defineProps<{ variant?: BadgeVariants['variant']; class?: string }>(), {
  variant: 'secondary',
  class: '',
})
</script>

<template>
  <span :class="cn(badgeVariants({ variant }), props.class)"><slot /></span>
</template>
