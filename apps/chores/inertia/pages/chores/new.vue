<script setup lang="ts">
import { Form } from '@adonisjs/inertia/vue'
import type { CategoryView, PersonOption } from '@shared/views'
import { urlFor } from '~/client'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import ChoreFields from '~/components/chore_fields.vue'
import Button from '@household/ui/components/button.vue'

defineOptions({ layout: AppLayout })

defineProps<{
  people: PersonOption[]
  categories: CategoryView[]
  tags: string[]
  today: string
}>()
</script>

<template>
  <Page title="New chore" :back="urlFor('chores.index')" back-label="Chores">
    <Form v-slot="{ errors, processing }" route="chores.store" class="grid gap-6">
      <ChoreFields
        :chore="null"
        :people="people"
        :categories="categories"
        :tags="tags"
        :today="today"
        :errors="errors"
      />
      <Button type="submit" class="w-fit" :disabled="processing">Add chore</Button>
    </Form>
  </Page>
</template>
