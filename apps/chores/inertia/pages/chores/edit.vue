<script setup lang="ts">
import { Form } from '@adonisjs/inertia/vue'
import type { CategoryView, ChoreView, PersonOption } from '@shared/views'
import { urlFor } from '~/client'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import ChoreFields from '~/components/chore_fields.vue'
import Button from '@household/ui/components/button.vue'

defineOptions({ layout: AppLayout })

defineProps<{
  chore: ChoreView
  people: PersonOption[]
  categories: CategoryView[]
  tags: string[]
  today: string
}>()
</script>

<template>
  <Page
    :title="`Edit ${chore.title}`"
    :back="urlFor('chores.show', { id: chore.id })"
    back-label="Chore"
  >
    <Form
      v-slot="{ errors, processing }"
      route="chores.update"
      :params="{ id: chore.id }"
      class="grid gap-6"
    >
      <ChoreFields
        :chore="chore"
        :people="people"
        :categories="categories"
        :tags="tags"
        :today="today"
        :errors="errors"
      />
      <Button type="submit" class="w-fit" :disabled="processing">Save</Button>
    </Form>
  </Page>
</template>
