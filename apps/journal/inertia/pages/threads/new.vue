<script setup lang="ts">
/** Opening a thread: what the episode is, who it is about, who sees it */
import { ref } from 'vue'
import { Form } from '@adonisjs/inertia/vue'
import type { PersonOption } from '@shared/views'
import { FACETS, FACET_INFO, VISIBILITIES, VISIBILITY_LABELS } from '@shared/entries'
import { urlFor } from '~/client'
import { localToday } from '~/lib/format'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Button from '@household/ui/components/button.vue'
import Checkbox from '@household/ui/components/checkbox.vue'
import Field from '@household/ui/components/field.vue'
import Input from '@household/ui/components/input.vue'
import Select from '@household/ui/components/select.vue'
import Textarea from '@household/ui/components/textarea.vue'

defineOptions({ layout: AppLayout })

defineProps<{ people: PersonOption[] }>()

const title = ref('')
const facet = ref<string | number | boolean | null>('health')
const visibility = ref<string | number | boolean | null>('adults')
const startDay = ref(localToday())
const notes = ref('')
const about = ref<Record<string, boolean>>({})
</script>

<template>
  <Page title="New thread" :back="urlFor('threads.index')" back-label="Threads">
    <Form v-slot="{ errors, processing }" route="threads.store" class="grid gap-4">
      <Field label="Title" for="title" :error="errors.title" hint="e.g. Ana's fever, December">
        <Input id="title" v-model="title" name="title" :aria-invalid="!!errors.title" />
      </Field>
      <div class="grid grid-cols-2 gap-4">
        <Field label="About" for="facet" :error="errors.facet">
          <Select
            id="facet"
            v-model="facet"
            name="facet"
            :options="FACETS.map((f) => ({ value: f, label: FACET_INFO[f].label }))"
          />
        </Field>
        <Field label="Started" for="startDay" :error="errors.startDay">
          <Input id="startDay" v-model="startDay" name="startDay" type="date" />
        </Field>
      </div>
      <Field label="Who sees it" for="visibility" :error="errors.visibility">
        <Select
          id="visibility"
          v-model="visibility"
          name="visibility"
          :options="VISIBILITIES.map((v) => ({ value: v, label: VISIBILITY_LABELS[v] }))"
        />
      </Field>
      <fieldset v-if="people.length" class="grid gap-2">
        <legend class="mb-1.5 text-sm font-medium">People</legend>
        <label v-for="p in people" :key="p.id" class="flex items-center gap-2 text-sm">
          <Checkbox v-model="about[p.id]" name="people[]" :value="p.id" />
          {{ p.name }}
        </label>
      </fieldset>
      <Field label="Notes" for="notes" :error="errors.notes" hint="Optional">
        <Textarea id="notes" v-model="notes" name="notes" rows="3" />
      </Field>
      <Button type="submit" class="w-fit" :disabled="processing">Open</Button>
    </Form>
  </Page>
</template>
