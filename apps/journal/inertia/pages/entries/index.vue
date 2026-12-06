<script setup lang="ts">
/** The entries the member may see, by day, newest first; filter by facet, tag or person */
import { computed, ref, watch } from 'vue'
import { router } from '@inertiajs/vue3'
import { Link } from '@adonisjs/inertia/vue'
import { Layers, Lock, Plus, Users } from '@lucide/vue'
import type { EntryFilters, EntryView, PersonOption, TagCount } from '@shared/views'
import { FACETS, FACET_INFO } from '@shared/entries'
import { urlFor } from '~/client'
import { formatDay } from '~/lib/format'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Badge from '@household/ui/components/badge.vue'
import Button from '@household/ui/components/button.vue'
import EmptyState from '@household/ui/components/empty_state.vue'
import List from '@household/ui/components/list.vue'
import ListRow from '@household/ui/components/list_row.vue'
import Section from '@household/ui/components/section.vue'
import Select from '@household/ui/components/select.vue'

defineOptions({ layout: AppLayout })

const props = defineProps<{
  entries: EntryView[]
  filters: EntryFilters
  tags: TagCount[]
  people: PersonOption[]
}>()

const tag = ref<string | number | boolean | null>(props.filters.tag ?? null)
const person = ref<string | number | boolean | null>(props.filters.person ?? null)
const facet = ref<string | number | boolean | null>(props.filters.facet ?? null)

watch([tag, person, facet], () => {
  const query: Record<string, string> = {}
  if (facet.value) query.facet = String(facet.value)
  if (tag.value) query.tag = String(tag.value)
  if (person.value) query.person = String(person.value)
  router.get(urlFor('entries.index'), query, { preserveState: true, replace: true })
})

const days = computed(() => {
  const groups: { day: string; entries: EntryView[] }[] = []
  for (const entry of props.entries) {
    const last = groups.at(-1)
    if (last?.day === entry.day) last.entries.push(entry)
    else groups.push({ day: entry.day, entries: [entry] })
  }
  return groups
})

const filtered = computed(() =>
  Boolean(props.filters.tag || props.filters.person || props.filters.facet)
)

function excerpt(body: string) {
  const text = body.replace(/\s+/g, ' ').trim()
  return text.length > 120 ? `${text.slice(0, 119)}…` : text
}
</script>

<template>
  <Page title="Entries">
    <template #actions>
      <Button :as="Link" :href="urlFor('entries.create')"><Plus /> New</Button>
    </template>

    <div class="mb-2 grid grid-cols-2 gap-2">
      <Select
        v-model="facet"
        aria-label="Facet"
        placeholder="Every facet"
        class="col-span-2"
        :options="FACETS.map((f) => ({ value: f, label: FACET_INFO[f].label }))"
      />
      <Select
        v-model="tag"
        aria-label="Tag"
        placeholder="Every tag"
        :options="tags.map((t) => ({ value: t.tag, label: `${t.tag} (${t.count})` }))"
      />
      <Select
        v-model="person"
        aria-label="About"
        placeholder="About anyone"
        :options="people.map((p) => ({ value: p.id, label: p.name }))"
      />
    </div>

    <List v-if="!entries.length" class="mt-6">
      <EmptyState v-if="filtered">No entries match.</EmptyState>
      <EmptyState v-else>No entries yet. Write the first one, or ask your assistant to.</EmptyState>
    </List>

    <Section
      v-for="group in days"
      :key="group.day"
      :title="formatDay(group.day, { weekday: true })"
    >
      <List>
        <ListRow
          v-for="e in group.entries"
          :key="e.id"
          :as="Link"
          :href="urlFor('entries.show', { id: e.id })"
        >
          <div class="grid min-w-0 flex-1 gap-1">
            <div class="flex items-center gap-2">
              <span class="truncate font-medium">{{ e.title ?? excerpt(e.body) }}</span>
              <Lock
                v-if="e.visibility === 'private'"
                class="size-4 shrink-0 text-muted-foreground"
                aria-label="Private"
              />
              <Users
                v-else-if="e.visibility === 'adults'"
                class="size-4 shrink-0 text-muted-foreground"
                aria-label="Adults"
              />
            </div>
            <p v-if="e.title" class="truncate text-sm text-muted-foreground">
              {{ excerpt(e.body) }}
            </p>
            <div class="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
              <span v-if="e.at">{{ e.at }} ·</span>
              <span>{{ e.names[e.author] }}</span>
              <Badge v-if="e.facet !== 'other'" variant="secondary">{{
                FACET_INFO[e.facet].label
              }}</Badge>
              <Badge v-if="e.thread" variant="outline"><Layers /> {{ e.thread.title }}</Badge>
              <Badge v-for="f in e.facts" :key="f.id" variant="info">{{ f.text }}</Badge>
              <Badge v-for="t in e.tags" :key="t" variant="outline">{{ t }}</Badge>
            </div>
          </div>
        </ListRow>
      </List>
    </Section>
  </Page>
</template>
