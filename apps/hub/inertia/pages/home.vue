<script setup lang="ts">
import { ExternalLink, Lock } from '@lucide/vue'
import type { AppView } from '@shared/views'
import { usePage } from '@inertiajs/vue3'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Badge from '@household/ui/components/badge.vue'
import EmptyState from '@household/ui/components/empty_state.vue'
import List from '@household/ui/components/list.vue'
import ListRow from '@household/ui/components/list_row.vue'

defineOptions({ layout: AppLayout })

defineProps<{ apps: AppView[] }>()
const page = usePage()
</script>

<template>
  <Page title="Apps">
    <List>
      <EmptyState v-if="!apps.length">
        No apps yet.
        <template v-if="page.props.member?.isAdmin">Add one under Apps.</template>
      </EmptyState>
      <ListRow v-for="a in apps" :key="a.id" as="a" :href="a.url" class="items-start">
        <div class="grid flex-1 gap-0.5">
          <span class="flex items-center gap-2 font-medium">
            {{ a.name }}
            <Badge v-if="a.sensitivity === 'private'" variant="warning"
              ><Lock class="size-3" /> private</Badge
            >
          </span>
          <span class="text-sm text-muted-foreground">{{ a.description }}</span>
        </div>
        <ExternalLink class="mt-1 size-4 text-muted-foreground" />
      </ListRow>
    </List>
  </Page>
</template>
