<script setup lang="ts">
/**
 * Every active chore, grouped by who it's assigned to, by category, or not
 * at all (a setting this browser remembers); archived ones at the end.
 * Filtered by category and by tag through the query string
 * (?category=<id>|none&tag=<tag>), so a filtered list can be shared.
 */
import { computed, ref, watch } from 'vue'
import { router } from '@inertiajs/vue3'
import { Link } from '@adonisjs/inertia/vue'
import { Plus, X } from '@lucide/vue'
import type { AssigneeGroup, CategoryView, ChoreListFilter, ChoreView } from '@shared/views'
import { urlFor } from '~/client'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import ChoreRow from '~/components/chore_row.vue'
import Button from '@household/ui/components/button.vue'
import EmptyState from '@household/ui/components/empty_state.vue'
import Field from '@household/ui/components/field.vue'
import List from '@household/ui/components/list.vue'
import Section from '@household/ui/components/section.vue'
import Select from '@household/ui/components/select.vue'

defineOptions({ layout: AppLayout })

const props = defineProps<{
  groups: AssigneeGroup[]
  archived: ChoreView[]
  filter: ChoreListFilter
  categories: CategoryView[]
  tags: string[]
}>()

const showArchived = ref(false)

/** How the list is grouped: remembered in this browser */
type Grouping = 'person' | 'category' | 'none'
const GROUPING_KEY = 'chores.grouping'
const groupingOptions = [
  { value: 'person', label: 'Person' },
  { value: 'category', label: 'Category' },
  { value: 'none', label: 'None' },
]
const stored = typeof localStorage === 'undefined' ? null : localStorage.getItem(GROUPING_KEY)
const grouping = ref<Grouping>(
  stored === 'category' || stored === 'none' || stored === 'person' ? stored : 'person'
)
watch(grouping, (value) => localStorage.setItem(GROUPING_KEY, value))

type Shown = { key: string; title: string | null; chores: ChoreView[] }
const shown = computed<Shown[]>(() => {
  if (grouping.value === 'person') {
    return props.groups.map((g) => ({
      key: g.assignee?.id ?? '',
      title: g.assignee?.name ?? 'Anyone',
      chores: g.chores,
    }))
  }
  const all = props.groups.flatMap((g) => g.chores)
  if (grouping.value === 'none') return all.length ? [{ key: 'all', title: null, chores: all }] : []
  const byCategory = new Map<string, Shown>()
  for (const chore of all) {
    const key = chore.category ? String(chore.category.id) : 'none'
    const group = byCategory.get(key) ?? {
      key,
      title: chore.category?.name ?? 'Uncategorised',
      chores: [],
    }
    group.chores.push(chore)
    byCategory.set(key, group)
  }
  // By name, uncategorised last
  return [...byCategory.values()].sort((a, b) =>
    a.key === 'none' ? 1 : b.key === 'none' ? -1 : (a.title ?? '').localeCompare(b.title ?? '')
  )
})
const filtered = computed(() => props.filter.category !== null || props.filter.tag !== null)

function show(changes: Partial<ChoreListFilter>) {
  const next = { ...props.filter, ...changes }
  const qs: Record<string, string> = {}
  if (next.category !== null) qs.category = String(next.category)
  if (next.tag) qs.tag = next.tag
  router.get(urlFor('chores.index'), qs, { preserveScroll: true })
}

const categoryOptions = computed(() => [
  ...props.categories.map((c) => ({ value: String(c.id), label: c.name })),
  { value: 'none', label: 'Uncategorised' },
])
const tagOptions = computed(() => props.tags.map((t) => ({ value: t, label: `#${t}` })))

const category = computed({
  get: () => (props.filter.category === null ? null : String(props.filter.category)),
  set: (value: string | number | boolean | null) =>
    show({
      category: value === null ? null : value === 'none' ? 'none' : Number(value),
    }),
})
const tag = computed({
  get: () => props.filter.tag,
  set: (value: string | number | boolean | null) => show({ tag: value ? String(value) : null }),
})
</script>

<template>
  <Page title="Chores">
    <template #actions>
      <Button :as="Link" route="chores.create" size="sm"><Plus /> New chore</Button>
    </template>

    <div class="mb-6 grid grid-cols-2 gap-3">
      <Field label="Group by" for="grouping" class="col-span-2 sm:col-span-1">
        <Select
          id="grouping"
          :model-value="grouping"
          :options="groupingOptions"
          @update:model-value="(v) => (grouping = v as Grouping)"
        />
      </Field>
      <Field v-if="categories.length" label="Category" for="filter-category">
        <Select
          id="filter-category"
          v-model="category"
          placeholder="All categories"
          :options="categoryOptions"
        />
      </Field>
      <Field v-if="tags.length" label="Tag" for="filter-tag">
        <Select id="filter-tag" v-model="tag" placeholder="All tags" :options="tagOptions" />
      </Field>
      <Button
        v-if="filtered"
        variant="ghost"
        size="sm"
        class="col-span-2 w-fit"
        @click="show({ category: null, tag: null })"
      >
        <X /> Show every chore
      </Button>
    </div>

    <List v-if="!groups.length">
      <EmptyState>{{ filtered ? 'No chores match.' : 'No chores yet.' }}</EmptyState>
    </List>

    <Section
      v-for="(g, i) in shown"
      :key="g.key"
      :title="g.title ?? undefined"
      :class="i === 0 ? 'mt-0' : ''"
    >
      <List>
        <ChoreRow v-for="c in g.chores" :key="c.id" :chore="c" />
      </List>
    </Section>

    <Section v-if="archived.length">
      <Button variant="ghost" size="sm" class="w-fit" @click="showArchived = !showArchived">
        {{ showArchived ? 'Hide' : 'Show' }} {{ archived.length }} archived
      </Button>
      <List v-if="showArchived">
        <ChoreRow v-for="c in archived" :key="c.id" :chore="c" />
      </List>
    </Section>
  </Page>
</template>
