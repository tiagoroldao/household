<script setup lang="ts">
/**
 * A chore counted from when it was last done: how much of its period has
 * passed, as a bar, with "done 9 days ago · 5 days left".
 */
import { computed } from 'vue'
import type { ChoreView } from '@shared/views'
import Bar from '@household/ui/components/bar.vue'

const props = defineProps<{ chore: Pick<ChoreView, 'window' | 'windowText' | 'status'> }>()

const fill = computed(
  () =>
    ({ overdue: 'bg-destructive', today: 'bg-warning', soon: 'bg-info' })[
      props.chore.status as string
    ] ?? ''
)
</script>

<template>
  <div v-if="chore.window" class="grid gap-1">
    <Bar
      :value="Math.max(0, chore.window.elapsed)"
      :max="chore.window.length"
      :class="fill"
      :aria-label="chore.windowText ?? undefined"
    />
    <span class="text-xs text-muted-foreground tabular">{{ chore.windowText }}</span>
  </div>
</template>
