<script setup lang="ts">
/**
 * The fields of an entry, for the new and edit pages. They sit inside an
 * Inertia `Form`, which reads them by name; the page passes its errors.
 */
import { computed, ref } from 'vue'
import type { EntryView, PersonOption, ThreadOption } from '@shared/views'
import { FACETS, FACET_INFO, VISIBILITIES, VISIBILITY_LABELS } from '@shared/entries'
import { localToday } from '~/lib/format'
import FactFields from '~/components/fact_fields.vue'
import Checkbox from '@household/ui/components/checkbox.vue'
import Field from '@household/ui/components/field.vue'
import Input from '@household/ui/components/input.vue'
import Select from '@household/ui/components/select.vue'
import Textarea from '@household/ui/components/textarea.vue'

const props = defineProps<{
  entry?: EntryView
  people: PersonOption[]
  threads: ThreadOption[]
  /** The thread a new entry starts in (from "Add an entry" on a thread) */
  threadId?: number | null
  errors: Partial<Record<string, string>>
}>()

const day = ref(props.entry?.day ?? localToday())
const at = ref(props.entry?.at ?? '')
const facet = ref<string | number | boolean | null>(props.entry?.facet ?? 'other')
// A native select can't submit null: '' is "no thread", and arrives as null
const thread = ref<string | number | boolean | null>(
  props.entry?.thread?.id ?? props.threadId ?? ''
)
const facetOptions = FACETS.map((f) => ({ value: f, label: FACET_INFO[f].label }))
const threadOptions = [
  { value: '', label: 'No thread' },
  ...props.threads.map((t) => ({ value: t.id, label: t.title })),
]
const title = ref(props.entry?.title ?? '')
const body = ref(props.entry?.body ?? '')
const visibility = ref<string | number | boolean | null>(props.entry?.visibility ?? 'private')
const tags = ref(props.entry?.tags.join(', ') ?? '')
const about = ref<Record<string, boolean>>(
  Object.fromEntries((props.entry?.people ?? []).map((id) => [id, true]))
)
// Who it is about now, in the hub's order: facts follow it (fact_fields.vue)
const entryPeople = computed(() => props.people.filter((p) => about.value[p.id]).map((p) => p.id))
const visibilityOptions = VISIBILITIES.map((v) => ({ value: v, label: VISIBILITY_LABELS[v] }))
</script>

<template>
  <div class="grid gap-4">
    <div class="grid grid-cols-2 gap-4">
      <Field label="Day" for="day" :error="errors.day">
        <Input id="day" v-model="day" name="day" type="date" :aria-invalid="!!errors.day" />
      </Field>
      <Field label="Time" for="at" :error="errors.at" hint="Optional">
        <Input id="at" v-model="at" name="at" type="time" :aria-invalid="!!errors.at" />
      </Field>
      <Field label="About" for="facet" :error="errors.facet">
        <Select
          id="facet"
          v-model="facet"
          name="facet"
          :options="facetOptions"
          :aria-invalid="!!errors.facet"
        />
      </Field>
      <Field label="Who sees it" for="visibility" :error="errors.visibility">
        <Select
          id="visibility"
          v-model="visibility"
          name="visibility"
          :options="visibilityOptions"
          :aria-invalid="!!errors.visibility"
        />
      </Field>
    </div>
    <Field v-if="threads.length" label="Thread" for="threadId" :error="errors.threadId">
      <Select
        id="threadId"
        v-model="thread"
        name="threadId"
        :options="threadOptions"
        :aria-invalid="!!errors.threadId"
      />
    </Field>
    <Field label="Title" for="title" :error="errors.title" hint="Optional">
      <Input id="title" v-model="title" name="title" :aria-invalid="!!errors.title" />
    </Field>
    <Field
      label="Entry"
      for="body"
      :error="errors.body"
      hint="In your own words. hh:// links to other apps' records become links."
    >
      <Textarea id="body" v-model="body" name="body" rows="12" :aria-invalid="!!errors.body" />
    </Field>
    <Field label="Tags" for="tags" :error="errors.tags" hint="Separated by commas or spaces">
      <Input id="tags" v-model="tags" name="tags" :aria-invalid="!!errors.tags" />
    </Field>
    <fieldset v-if="people.length" class="grid gap-2">
      <legend class="mb-1.5 text-sm font-medium">People</legend>
      <label v-for="p in people" :key="p.id" class="flex items-center gap-2 text-sm">
        <Checkbox v-model="about[p.id]" name="people[]" :value="p.id" />
        {{ p.name }}
      </label>
      <p v-if="errors.people" class="text-sm text-destructive">{{ errors.people }}</p>
    </fieldset>
    <FactFields
      :facts="entry?.facts ?? []"
      :people="people"
      :day="day"
      :entry-people="entryPeople"
      :error="errors.facts"
    />
  </div>
</template>
