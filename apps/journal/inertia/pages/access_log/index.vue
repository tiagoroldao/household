<script setup lang="ts">
/**
 * The MCP calls made for the signed-in member: which client read or
 * wrote what, and when. Entry titles and bodies are never logged.
 */
import type { LoggedCallView } from '@shared/views'
import { formatDateTime } from '~/lib/format'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Badge from '@household/ui/components/badge.vue'
import EmptyState from '@household/ui/components/empty_state.vue'
import List from '@household/ui/components/list.vue'
import ListRow from '@household/ui/components/list_row.vue'

defineOptions({ layout: AppLayout })

defineProps<{ calls: LoggedCallView[] }>()

function clientName(clientId: string | null) {
  if (!clientId) return 'Unknown client'
  return clientId.startsWith('pat:') ? 'Personal token' : clientId
}
</script>

<template>
  <Page title="Access log">
    <template #subtitle
      >Every call your assistants made to the journal for you, newest first.</template
    >
    <List>
      <EmptyState v-if="!calls.length">No calls yet.</EmptyState>
      <ListRow v-for="c in calls" :key="c.id">
        <div class="grid min-w-0 flex-1 gap-1">
          <div class="flex items-center gap-2">
            <span class="font-mono text-sm">{{ c.tool }}</span>
            <Badge :variant="c.write ? 'warning' : 'outline'">{{
              c.write ? 'write' : 'read'
            }}</Badge>
          </div>
          <p v-if="c.args" class="truncate text-sm text-muted-foreground">
            {{ c.args }}
          </p>
          <p class="text-xs text-muted-foreground">
            {{ formatDateTime(c.at) }} · {{ clientName(c.clientId) }}
          </p>
        </div>
      </ListRow>
    </List>
  </Page>
</template>
