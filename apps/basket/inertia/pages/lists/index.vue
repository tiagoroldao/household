<script setup lang="ts">
import { router } from '@inertiajs/vue3'
import { Form, Link } from '@adonisjs/inertia/vue'
import { Plus } from '@lucide/vue'
import type { ShoppingListSummary } from '@shared/views'
import { urlFor } from '~/client'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Badge from '@household/ui/components/badge.vue'
import Button from '@household/ui/components/button.vue'
import Checkbox from '@household/ui/components/checkbox.vue'
import EmptyState from '@household/ui/components/empty_state.vue'
import Input from '@household/ui/components/input.vue'
import List from '@household/ui/components/list.vue'
import ListRow from '@household/ui/components/list_row.vue'

defineOptions({ layout: AppLayout })

defineProps<{ lists: ShoppingListSummary[]; showArchived: boolean }>()

function toggleArchived(show: boolean) {
  router.get(urlFor('shopping_lists.index'), show ? { archived: '1' } : {}, { preserveState: true })
}
</script>

<template>
  <Page title="Shopping lists">
    <Form
      v-slot="{ errors, processing }"
      route="shopping_lists.store"
      class="mb-4 flex gap-2"
      reset-on-success
    >
      <Input name="name" placeholder="New list name" :aria-invalid="!!errors.name" />
      <Button type="submit" :disabled="processing"><Plus /> Add</Button>
    </Form>

    <List>
      <EmptyState v-if="!lists.length">No lists yet.</EmptyState>
      <ListRow
        v-for="l in lists"
        :key="l.id"
        :as="Link"
        :href="urlFor('shopping_lists.show', { id: l.id })"
      >
        <span class="flex-1">{{ l.name }}</span>
        <Badge v-if="l.archived" variant="outline">archived</Badge>
        <span class="text-sm text-muted-foreground"
          >{{ l.openCount }} / {{ l.itemCount }} to buy</span
        >
      </ListRow>
    </List>

    <label class="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
      <Checkbox :model-value="showArchived" @update:model-value="toggleArchived(!!$event)" />
      Show archived
    </label>
  </Page>
</template>
