<script setup lang="ts">
import { Form } from '@adonisjs/inertia/vue'
import { Trash } from '@lucide/vue'
import type { ItemView } from '@shared/views'
import { urlFor } from '~/client'
import { formatDateTime } from '~/lib/format'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Button from '@household/ui/components/button.vue'

defineOptions({ layout: AppLayout })

defineProps<{ item: ItemView }>()
</script>

<template>
  <Page :title="item.title" :back="urlFor('items.index')" back-label="Items">
    <template #subtitle>Added {{ formatDateTime(item.createdAt) }}</template>
    <template #actions>
      <Form route="items.destroy" :params="{ id: item.id }">
        <Button type="submit" variant="ghost" size="icon" aria-label="Delete"><Trash /></Button>
      </Form>
    </template>
    <p v-if="item.notes" class="whitespace-pre-line">{{ item.notes }}</p>
    <p class="mt-6 font-mono text-xs text-muted-foreground">{{ item.uri }}</p>
  </Page>
</template>
