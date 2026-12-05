<script setup lang="ts">
/** The app registry: add an app from its URL, then give it the secret shown */
import { Form } from '@adonisjs/inertia/vue'
import { Lock, Plus, RefreshCw, RotateCcwKey, Trash } from '@lucide/vue'
import type { AppView } from '@shared/views'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Badge from '@household/ui/components/badge.vue'
import Button from '@household/ui/components/button.vue'
import EmptyState from '@household/ui/components/empty_state.vue'
import Input from '@household/ui/components/input.vue'
import List from '@household/ui/components/list.vue'
import ListRow from '@household/ui/components/list_row.vue'

defineOptions({ layout: AppLayout })

defineProps<{ apps: AppView[] }>()
</script>

<template>
  <Page title="Apps">
    <template #subtitle>
      Add an app from its address: the hub reads its manifest and shows a secret to put in the app's
      environment.
    </template>
    <Form
      v-slot="{ errors, processing }"
      route="apps.store"
      class="mb-4 flex gap-2"
      reset-on-success
    >
      <Input name="url" placeholder="https://journal.example.com" :aria-invalid="!!errors.url" />
      <Button type="submit" :disabled="processing"><Plus /> Add</Button>
    </Form>

    <List>
      <EmptyState v-if="!apps.length">No apps yet.</EmptyState>
      <ListRow v-for="a in apps" :key="a.id" class="items-start">
        <div class="grid flex-1 gap-0.5">
          <span class="flex items-center gap-2 font-medium">
            {{ a.name }}
            <span class="font-mono text-xs text-muted-foreground"
              >{{ a.id }} · v{{ a.version }}</span
            >
            <Badge v-if="a.sensitivity === 'private'" variant="warning"
              ><Lock class="size-3" /> private</Badge
            >
          </span>
          <span class="text-sm text-muted-foreground">{{ a.url }}</span>
        </div>
        <Form route="apps.refresh" :params="{ id: a.id }">
          <Button type="submit" variant="ghost" size="icon" aria-label="Read its manifest again"
            ><RefreshCw
          /></Button>
        </Form>
        <Form route="apps.rotate" :params="{ id: a.id }">
          <Button type="submit" variant="ghost" size="icon" aria-label="New secret"
            ><RotateCcwKey
          /></Button>
        </Form>
        <Form route="apps.destroy" :params="{ id: a.id }">
          <Button type="submit" variant="ghost" size="icon" aria-label="Remove"><Trash /></Button>
        </Form>
      </ListRow>
    </List>
  </Page>
</template>
