<script setup lang="ts">
/**
 * One thread: its entries the member may see, oldest first, with their
 * facts; anyone who sees it adds entries, closes or reopens it.
 */
import { Form, Link } from '@adonisjs/inertia/vue'
import { usePage } from '@inertiajs/vue3'
import { ArrowRightLeft, Plus, Trash } from '@lucide/vue'
import type { ThreadDetail } from '@shared/views'
import { FACET_INFO, VISIBILITY_LABELS } from '@shared/entries'
import { urlFor } from '~/client'
import { formatDay } from '~/lib/format'
import { openLinkUrl } from '~/lib/links'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Badge from '@household/ui/components/badge.vue'
import Button from '@household/ui/components/button.vue'
import EmptyState from '@household/ui/components/empty_state.vue'
import List from '@household/ui/components/list.vue'
import ListRow from '@household/ui/components/list_row.vue'

defineOptions({ layout: AppLayout })

defineProps<{ thread: ThreadDetail; mine: boolean }>()

const page = usePage()
const confirmDelete = () => window.confirm('Delete this thread? Its entries stay.')

function excerpt(body: string) {
  const text = body.replace(/\s+/g, ' ').trim()
  return text.length > 140 ? `${text.slice(0, 139)}…` : text
}
</script>

<template>
  <Page :title="thread.title" :back="urlFor('threads.index')" back-label="Threads">
    <template #subtitle>
      {{ formatDay(thread.startDay) }}
      <template v-if="thread.endDay"> – {{ formatDay(thread.endDay) }}</template>
      · opened by {{ thread.names[thread.createdBy] }}
    </template>
    <template #actions>
      <Form
        v-if="mine"
        route="threads.destroy"
        :params="{ id: thread.id }"
        :on-before="confirmDelete"
      >
        <Button type="submit" variant="ghost" size="icon" aria-label="Delete"><Trash /></Button>
      </Form>
    </template>

    <div class="mb-4 flex flex-wrap items-center gap-1.5">
      <Badge :variant="thread.status === 'open' ? 'warning' : 'outline'">{{ thread.status }}</Badge>
      <Badge variant="secondary">{{ FACET_INFO[thread.facet].label }}</Badge>
      <Badge variant="outline">{{ VISIBILITY_LABELS[thread.visibility] }}</Badge>
      <Badge v-for="id in thread.people" :key="id">{{ thread.names[id] }}</Badge>
    </div>

    <p
      v-if="thread.extractedTo"
      class="mb-4 flex items-center gap-1.5 rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground"
    >
      <ArrowRightLeft class="size-4 shrink-0" /> Moved to
      <a
        :href="openLinkUrl(page.props.hubUrl, thread.extractedTo)"
        class="font-mono text-primary underline underline-offset-2"
        >{{ thread.extractedTo }}</a
      >
    </p>

    <p v-if="thread.notes" class="mb-4 text-sm whitespace-pre-line">{{ thread.notes }}</p>

    <div class="mb-6 flex flex-wrap gap-2">
      <Button :as="Link" :href="`${urlFor('entries.create')}?thread=${thread.id}`" size="sm">
        <Plus /> Add an entry
      </Button>
      <Form route="threads.update" :params="{ id: thread.id }">
        <input type="hidden" name="status" :value="thread.status === 'open' ? 'closed' : 'open'" />
        <Button type="submit" variant="outline" size="sm">
          {{ thread.status === 'open' ? 'Close' : 'Reopen' }}
        </Button>
      </Form>
    </div>

    <List>
      <EmptyState v-if="!thread.entries.length">No entries yet.</EmptyState>
      <ListRow
        v-for="e in thread.entries"
        :key="e.id"
        :as="Link"
        :href="urlFor('entries.show', { id: e.id })"
      >
        <div class="grid min-w-0 flex-1 gap-1">
          <span class="text-sm text-muted-foreground">
            {{ formatDay(e.day, { weekday: true })
            }}<template v-if="e.at"> · {{ e.at }}</template> · {{ e.names[e.author] }}
          </span>
          <span class="font-medium">{{ e.title ?? excerpt(e.body) }}</span>
          <div v-if="e.facts.length" class="flex flex-wrap gap-1">
            <Badge v-for="f in e.facts" :key="f.id" variant="info">
              {{ f.text }}<template v-if="f.at"> · {{ f.at }}</template>
            </Badge>
          </div>
        </div>
      </ListRow>
    </List>
  </Page>
</template>
