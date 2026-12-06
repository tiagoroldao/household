<script setup lang="ts">
/**
 * An entry's facts on the new and edit pages: a type from the registry,
 * then that type's fields (shared/facts.ts), who it is about and when.
 * They sit inside the entry's `Form` as `facts[i][…]`; the form sends all
 * of them, so a fact removed here is removed from the entry. Facts that
 * took the entry's day or person follow it as those change (followEntry),
 * as they do when an entry changes over MCP.
 */
import { ref, watch } from 'vue'
import type { FactView, PersonOption } from '@shared/views'
import { FACET_INFO } from '@shared/entries'
import { FACT_TYPE_NAMES, factType, followEntry, type FactField } from '@shared/facts'
import Button from '@household/ui/components/button.vue'
import Field from '@household/ui/components/field.vue'
import Input from '@household/ui/components/input.vue'
import Select from '@household/ui/components/select.vue'

const props = defineProps<{
  facts: FactView[]
  people: PersonOption[]
  /** The entry's day and people as the form has them now */
  day: string
  entryPeople: string[]
  error?: string
}>()

type Row = {
  key: number
  type: string | null
  person: string | null
  day: string
  at: string
  data: Record<string, string | null>
}

let nextKey = 0
const rows = ref<Row[]>(
  props.facts.map((f) => ({
    key: nextKey++,
    type: f.type,
    person: f.person,
    day: f.day,
    at: f.at ?? '',
    data: Object.fromEntries(Object.entries(f.data).map(([k, v]) => [k, String(v)])),
  }))
)

const typeOptions = FACT_TYPE_NAMES.map((name) => {
  const spec = factType(name)!
  return { value: name, label: `${FACET_INFO[spec.facet].label}: ${spec.label}` }
})
const personOptions = props.people.map((p) => ({ value: p.id, label: p.name }))

function add() {
  rows.value.push({
    key: nextKey++,
    type: null,
    person: props.entryPeople.length === 1 ? props.entryPeople[0] : null,
    day: props.day,
    at: '',
    data: {},
  })
}

function remove(key: number) {
  rows.value = rows.value.filter((r) => r.key !== key)
}

/** A new type keeps the values of the fields it shares with the old one */
function retype(row: Row, type: string | number | boolean | null | undefined) {
  row.type = type === null || type === undefined ? null : String(type)
  const names = new Set(factType(row.type ?? '')?.fields.map((f) => f.name) ?? [])
  row.data = Object.fromEntries(Object.entries(row.data).filter(([k]) => names.has(k)))
}

function choiceOptions(field: Extract<FactField, { kind: 'choice' }>) {
  return field.options.map((o) => ({ value: o, label: o }))
}

watch(
  () => ({ day: props.day, people: [...props.entryPeople] }),
  (after, before) => {
    rows.value = followEntry(rows.value, before, after)
  }
)
</script>

<template>
  <fieldset class="grid gap-3">
    <legend class="mb-1.5 text-sm font-medium">Facts</legend>
    <p class="text-sm text-muted-foreground">
      Values worth finding later: a temperature, a dose, a symptom, a first.
    </p>
    <div
      v-for="(row, i) in rows"
      :key="row.key"
      class="grid gap-3 rounded-md border border-border bg-card p-3"
    >
      <div class="flex items-end gap-2">
        <Field label="Type" :for="`fact-${row.key}-type`" class="flex-1">
          <Select
            :id="`fact-${row.key}-type`"
            :model-value="row.type"
            :name="`facts[${i}][type]`"
            :options="typeOptions"
            placeholder="Choose a type"
            required
            @update:model-value="retype(row, $event)"
          />
        </Field>
        <Button type="button" variant="ghost" @click="remove(row.key)">Remove</Button>
      </div>
      <input type="hidden" :name="`facts[${i}][day]`" :value="row.day" />
      <div v-if="row.type && factType(row.type)" class="grid grid-cols-2 gap-3">
        <Field v-if="factType(row.type)!.aboutPerson" label="About" :for="`fact-${row.key}-person`">
          <Select
            :id="`fact-${row.key}-person`"
            v-model="row.person"
            :name="`facts[${i}][person]`"
            :options="personOptions"
            placeholder="Choose someone"
            required
          />
        </Field>
        <Field label="Time" :for="`fact-${row.key}-at`" hint="Optional">
          <Input
            :id="`fact-${row.key}-at`"
            v-model="row.at"
            :name="`facts[${i}][at]`"
            type="time"
          />
        </Field>
        <Field
          v-for="field in factType(row.type)!.fields"
          :key="field.name"
          :label="field.name[0].toUpperCase() + field.name.slice(1)"
          :for="`fact-${row.key}-${field.name}`"
          :hint="field.required ? field.description : `${field.description} (optional)`"
        >
          <Select
            v-if="field.kind === 'choice'"
            :id="`fact-${row.key}-${field.name}`"
            v-model="row.data[field.name]"
            :name="`facts[${i}][data][${field.name}]`"
            :options="choiceOptions(field)"
            placeholder="—"
            :required="field.required"
          />
          <Input
            v-else
            :id="`fact-${row.key}-${field.name}`"
            v-model="row.data[field.name]"
            :name="`facts[${i}][data][${field.name}]`"
            :type="field.kind === 'number' ? 'number' : 'text'"
            :step="field.kind === 'number' ? 'any' : undefined"
            :inputmode="field.kind === 'number' ? 'decimal' : undefined"
            :required="field.required"
          />
        </Field>
      </div>
    </div>
    <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
    <Button type="button" variant="outline" class="w-fit" @click="add">Add a fact</Button>
  </fieldset>
</template>
