<script setup lang="ts">
/** A price change: ▲ 6.7% in the "up" colour, ▼ in the "down" one */
import { TrendingDown, TrendingUp } from '@lucide/vue'

defineProps<{ pct: number }>()
</script>

<template>
  <span
    class="inline-flex items-center gap-1 font-medium tabular"
    :class="pct > 0 ? 'text-price-up' : 'text-price-down'"
  >
    <TrendingUp v-if="pct > 0" class="size-4" />
    <TrendingDown v-else class="size-4" />
    {{ Math.abs(pct) }}%<slot />
  </span>
</template>
