<script setup lang="ts">
import { Form } from '@adonisjs/inertia/vue'
import type { EntryView, PersonOption } from '@shared/views'
import { urlFor } from '~/client'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import EntryFields from '~/components/entry_fields.vue'
import Button from '@household/ui/components/button.vue'

defineOptions({ layout: AppLayout })

defineProps<{ entry: EntryView; people: PersonOption[] }>()
</script>

<template>
  <Page title="Edit entry" :back="urlFor('entries.show', { id: entry.id })" back-label="Entry">
    <Form
      v-slot="{ errors, processing }"
      route="entries.update"
      :params="{ id: entry.id }"
      class="grid gap-6"
    >
      <EntryFields :entry="entry" :people="people" :errors="errors" />
      <Button type="submit" class="w-fit" :disabled="processing">Save</Button>
    </Form>
  </Page>
</template>
