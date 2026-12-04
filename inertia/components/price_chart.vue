<script setup lang="ts">
/**
 * A product's normalised price over time, one line per store. Hollow dots
 * are promotions. Colours are the chart tokens (--chart-1…6).
 */
import { computed } from 'vue'
import type { PriceObservation } from '@shared/views'

const props = defineProps<{ history: PriceObservation[] }>()

const W = 320
const H = 140
const P = 8
const COLOURS = ['--chart-1', '--chart-2', '--chart-3', '--chart-4', '--chart-5', '--chart-6']

const chart = computed(() => {
  const h = props.history
  if (h.length < 2) return null
  const times = h.map((o) => new Date(o.date).getTime())
  const values = h.map((o) => o.normalizedPrice)
  const [t0, t1] = [Math.min(...times), Math.max(...times)]
  const [v0, v1] = [Math.min(...values) * 0.95, Math.max(...values) * 1.05]
  const x = (t: number) => P + ((t - t0) / Math.max(1, t1 - t0)) * (W - 2 * P)
  const y = (v: number) => H - P - ((v - v0) / Math.max(1e-9, v1 - v0)) * (H - 2 * P)
  const byStore = new Map<string, PriceObservation[]>()
  for (const o of h) {
    const key = o.storeName ?? 'Unknown store'
    byStore.set(key, [...(byStore.get(key) ?? []), o])
  }
  return [...byStore.entries()].map(([store, points], i) => ({
    store,
    colour: `var(${COLOURS[i % COLOURS.length]})`,
    points: points.map((o) => ({
      x: x(new Date(o.date).getTime()),
      y: y(o.normalizedPrice),
      promo: o.onPromo,
    })),
  }))
})
</script>

<template>
  <div v-if="chart" class="grid gap-3">
    <svg :viewBox="`0 0 ${W} ${H}`" class="h-auto w-full" role="img" aria-label="Price over time">
      <g v-for="s in chart" :key="s.store">
        <polyline
          :points="s.points.map((p) => `${p.x},${p.y}`).join(' ')"
          fill="none"
          :stroke="s.colour"
          stroke-width="2"
        />
        <circle
          v-for="(p, i) in s.points"
          :key="i"
          :cx="p.x"
          :cy="p.y"
          r="3.5"
          :fill="p.promo ? 'none' : s.colour"
          :stroke="s.colour"
          stroke-width="1.5"
        />
      </g>
    </svg>
    <div class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <span v-for="s in chart" :key="s.store" class="inline-flex items-center gap-1.5">
        <span class="size-2.5 rounded-full" :style="{ background: s.colour }" />{{ s.store }}
      </span>
      <span>○ promotion</span>
    </div>
  </div>
</template>
