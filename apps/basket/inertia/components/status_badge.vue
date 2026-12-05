<script setup lang="ts">
/** A Trip's or a receipt's status (shared/statuses.ts) */
import { computed } from 'vue'
import Badge from '@household/ui/components/badge.vue'
import type { BadgeVariants } from '@household/ui/variants'
import {
  RECEIPT_STATUS_LABELS,
  TRIP_STATUS_LABELS,
  type ReceiptStatus,
  type TripStatus,
} from '@shared/statuses'

const props = defineProps<{ status: TripStatus | ReceiptStatus }>()

const TONES: Record<TripStatus | ReceiptStatus, BadgeVariants['variant']> = {
  open: 'outline',
  to_parse: 'warning',
  parsed: 'info',
  reviewed: 'success',
  error: 'destructive',
}
const label = computed(
  () =>
    (TRIP_STATUS_LABELS as Record<string, string>)[props.status] ??
    (RECEIPT_STATUS_LABELS as Record<string, string>)[props.status]
)
</script>

<template>
  <Badge :variant="TONES[status]">{{ label }}</Badge>
</template>
