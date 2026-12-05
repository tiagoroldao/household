<script setup lang="ts">
import { Form, Link } from '@adonisjs/inertia/vue'
import { Plus } from '@lucide/vue'
import type { ItemView } from '@shared/views'
import { urlFor } from '~/client'
import { formatDate } from '~/lib/format'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Button from '@household/ui/components/button.vue'
import EmptyState from '@household/ui/components/empty_state.vue'
import Input from '@household/ui/components/input.vue'
import List from '@household/ui/components/list.vue'
import ListRow from '@household/ui/components/list_row.vue'

defineOptions({ layout: AppLayout })

defineProps<{ items: ItemView[] }>()
</script>

<template>
  <Page title="Items">
    <Form
      v-slot="{ errors, processing }"
      route="items.store"
      class="mb-4 flex gap-2"
      reset-on-success
    >
      <Input name="title" placeholder="New item" :aria-invalid="!!errors.title" />
      <Button type="submit" :disabled="processing"><Plus /> Add</Button>
    </Form>

    <List>
      <EmptyState v-if="!items.length">No items yet.</EmptyState>
      <ListRow v-for="i in items" :key="i.id" :as="Link" :href="urlFor('items.show', { id: i.id })">
        <span class="flex-1">{{ i.title }}</span>
        <span class="text-sm text-muted-foreground">{{ formatDate(i.createdAt) }}</span>
      </ListRow>
    </List>
  </Page>
</template>
