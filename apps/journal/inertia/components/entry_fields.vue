<script setup lang="ts">
/**
 * The fields of an entry, for the new and edit pages. They sit inside an
 * Inertia `Form`, which reads them by name; the page passes its errors.
 */
import { ref } from 'vue'
import type { EntryView, PersonOption } from '@shared/views'
import { VISIBILITIES, VISIBILITY_LABELS } from '@shared/entries'
import { localToday } from '~/lib/format'
import Checkbox from '@household/ui/components/checkbox.vue'
import Field from '@household/ui/components/field.vue'
import Input from '@household/ui/components/input.vue'
import Select from '@household/ui/components/select.vue'
import Textarea from '@household/ui/components/textarea.vue'

const props = defineProps<{
  entry?: EntryView
  people: PersonOption[]
  errors: Partial<Record<string, string>>
}>()

const day = ref(props.entry?.day ?? localToday())
const title = ref(props.entry?.title ?? '')
const body = ref(props.entry?.body ?? '')
const visibility = ref<string | number | boolean | null>(props.entry?.visibility ?? 'private')
const tags = ref(props.entry?.tags.join(', ') ?? '')
const about = ref<Record<string, boolean>>(
  Object.fromEntries((props.entry?.people ?? []).map((id) => [id, true]))
)
const visibilityOptions = VISIBILITIES.map((v) => ({ value: v, label: VISIBILITY_LABELS[v] }))
</script>

<template>
  <div class="grid gap-4">
    <div class="grid gap-4 sm:grid-cols-2">
      <Field label="Day" for="day" :error="errors.day">
        <Input id="day" v-model="day" name="day" type="date" :aria-invalid="!!errors.day" />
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
      <legend class="mb-1.5 text-sm font-medium">About</legend>
      <label v-for="p in people" :key="p.id" class="flex items-center gap-2 text-sm">
        <Checkbox v-model="about[p.id]" name="people[]" :value="p.id" />
        {{ p.name }}
      </label>
      <p v-if="errors.people" class="text-sm text-destructive">{{ errors.people }}</p>
    </fieldset>
  </div>
</template>
