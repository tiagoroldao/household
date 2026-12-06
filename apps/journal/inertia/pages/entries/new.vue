<script setup lang="ts">
import { Form } from '@adonisjs/inertia/vue'
import type { PersonOption, ThreadOption } from '@shared/views'
import { urlFor } from '~/client'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import EntryFields from '~/components/entry_fields.vue'
import Button from '@household/ui/components/button.vue'

defineOptions({ layout: AppLayout })

defineProps<{ people: PersonOption[]; threads: ThreadOption[]; threadId: number | null }>()
</script>

<template>
  <Page title="New entry" :back="urlFor('entries.index')" back-label="Entries">
    <Form v-slot="{ errors, processing }" route="entries.store" class="grid gap-6">
      <EntryFields :people="people" :threads="threads" :thread-id="threadId" :errors="errors" />
      <Button type="submit" class="w-fit" :disabled="processing">Save</Button>
    </Form>
  </Page>
</template>
