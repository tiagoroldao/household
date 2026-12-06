<script setup lang="ts">
/** Threads the member may see: episodes spanning several entries, open ones first */
import { ref, watch } from 'vue'
import { router } from '@inertiajs/vue3'
import { Link } from '@adonisjs/inertia/vue'
import { Lock, Plus, Users } from '@lucide/vue'
import type { ThreadStatus, ThreadView } from '@shared/views'
import { FACET_INFO } from '@shared/entries'
import { urlFor } from '~/client'
import { formatDay } from '~/lib/format'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Badge from '@household/ui/components/badge.vue'
import Button from '@household/ui/components/button.vue'
import EmptyState from '@household/ui/components/empty_state.vue'
import List from '@household/ui/components/list.vue'
import ListRow from '@household/ui/components/list_row.vue'
import Select from '@household/ui/components/select.vue'

defineOptions({ layout: AppLayout })

const props = defineProps<{ threads: ThreadView[]; status: ThreadStatus | null }>()

const status = ref<string | number | boolean | null>(props.status)
watch(status, () => {
  const query: Record<string, string> = status.value ? { status: String(status.value) } : {}
  router.get(urlFor('threads.index'), query, { preserveState: true, replace: true })
})

function span(t: ThreadView) {
  return t.endDay
    ? `${formatDay(t.startDay)} – ${formatDay(t.endDay)}`
    : `Since ${formatDay(t.startDay)}`
}
</script>

<template>
  <Page title="Threads">
    <template #subtitle>Episodes that span several entries: an illness, a move, a trip.</template>
    <template #actions>
      <Button :as="Link" :href="urlFor('threads.create')"><Plus /> New</Button>
    </template>

    <Select
      v-model="status"
      aria-label="Status"
      placeholder="Open and closed"
      class="mb-4"
      :options="[
        { value: 'open', label: 'Open' },
        { value: 'closed', label: 'Closed' },
      ]"
    />

    <List>
      <EmptyState v-if="!threads.length">
        No threads. Open one for something that will span several entries.
      </EmptyState>
      <ListRow
        v-for="t in threads"
        :key="t.id"
        :as="Link"
        :href="urlFor('threads.show', { id: t.id })"
      >
        <div class="grid min-w-0 flex-1 gap-1">
          <div class="flex items-center gap-2">
            <span class="truncate font-medium">{{ t.title }}</span>
            <Lock v-if="t.visibility === 'private'" class="size-4 shrink-0 text-muted-foreground" />
            <Users
              v-else-if="t.visibility === 'adults'"
              class="size-4 shrink-0 text-muted-foreground"
            />
          </div>
          <div class="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
            <Badge :variant="t.status === 'open' ? 'warning' : 'outline'">{{ t.status }}</Badge>
            <Badge variant="secondary">{{ FACET_INFO[t.facet].label }}</Badge>
            <span>{{ span(t) }} · {{ t.entryCount }} entries</span>
          </div>
        </div>
      </ListRow>
    </List>
  </Page>
</template>
