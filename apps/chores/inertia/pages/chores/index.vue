<script setup lang="ts">
/** Every active chore, by who it's assigned to; archived ones at the end */
import { ref } from 'vue'
import { Link } from '@adonisjs/inertia/vue'
import { Plus } from '@lucide/vue'
import type { AssigneeGroup, ChoreView } from '@shared/views'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import ChoreRow from '~/components/chore_row.vue'
import Button from '@household/ui/components/button.vue'
import EmptyState from '@household/ui/components/empty_state.vue'
import List from '@household/ui/components/list.vue'
import Section from '@household/ui/components/section.vue'

defineOptions({ layout: AppLayout })

defineProps<{ groups: AssigneeGroup[]; archived: ChoreView[] }>()

const showArchived = ref(false)
</script>

<template>
  <Page title="Chores">
    <template #actions>
      <Button :as="Link" route="chores.create" size="sm"><Plus /> New chore</Button>
    </template>

    <List v-if="!groups.length">
      <EmptyState>No chores yet.</EmptyState>
    </List>

    <Section
      v-for="(g, i) in groups"
      :key="g.assignee?.id ?? ''"
      :title="g.assignee?.name ?? 'Anyone'"
      :class="i === 0 ? 'mt-0' : ''"
    >
      <List>
        <ChoreRow v-for="c in g.chores" :key="c.id" :chore="c" />
      </List>
    </Section>

    <Section v-if="archived.length">
      <Button variant="ghost" size="sm" class="w-fit" @click="showArchived = !showArchived">
        {{ showArchived ? 'Hide' : 'Show' }} {{ archived.length }} archived
      </Button>
      <List v-if="showArchived">
        <ChoreRow v-for="c in archived" :key="c.id" :chore="c" />
      </List>
    </Section>
  </Page>
</template>
