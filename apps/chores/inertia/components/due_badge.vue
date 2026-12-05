<script setup lang="ts">
/** When a chore is due, in words, coloured by how urgent it is */
import type { ChoreView } from '@shared/views'
import type { DueStatus } from '@shared/schedules'
import Badge from '@household/ui/components/badge.vue'

defineProps<{ chore: Pick<ChoreView, 'status' | 'dueText' | 'archived'> }>()

const variants = {
  overdue: 'destructive',
  today: 'warning',
  upcoming: 'outline',
  done: 'success',
} as const satisfies Record<DueStatus, string>
</script>

<template>
  <Badge v-if="chore.archived" variant="secondary">archived</Badge>
  <Badge v-else :variant="variants[chore.status]">{{ chore.dueText }}</Badge>
</template>
