<script setup lang="ts">
/** What needs doing: overdue, due today, needing attention, and the next 7 days */
import { computed } from 'vue'
import { Link } from '@adonisjs/inertia/vue'
import { Plus } from '@lucide/vue'
import type { PersonOption, TodayBoard } from '@shared/views'
import { formatDay } from '@shared/days'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import ChoreRow from '~/components/chore_row.vue'
import Button from '@household/ui/components/button.vue'
import EmptyState from '@household/ui/components/empty_state.vue'
import List from '@household/ui/components/list.vue'
import Section from '@household/ui/components/section.vue'

defineOptions({ layout: AppLayout })

const props = defineProps<{ board: TodayBoard; people: PersonOption[] }>()

const nothing = computed(
  () =>
    !props.board.overdue.length &&
    !props.board.dueToday.length &&
    !props.board.soon.length &&
    !props.board.upcoming.length
)
</script>

<template>
  <Page title="Today">
    <template #subtitle>{{ formatDay(board.today) }}</template>
    <template #actions>
      <Button :as="Link" route="chores.create" variant="outline" size="sm"><Plus /> New</Button>
    </template>

    <List v-if="nothing">
      <EmptyState>Nothing due this week.</EmptyState>
    </List>

    <template v-else>
      <Section v-if="board.overdue.length" title="Overdue" class="mt-0">
        <List>
          <ChoreRow v-for="c in board.overdue" :key="c.id" :chore="c" :people="people" />
        </List>
      </Section>

      <Section title="Due today" :class="board.overdue.length ? '' : 'mt-0'">
        <List>
          <EmptyState v-if="!board.dueToday.length">Nothing else due today.</EmptyState>
          <ChoreRow v-for="c in board.dueToday" :key="c.id" :chore="c" :people="people" />
        </List>
      </Section>

      <Section v-if="board.soon.length" title="Needs attention">
        <List>
          <ChoreRow v-for="c in board.soon" :key="c.id" :chore="c" :people="people" />
        </List>
      </Section>

      <Section v-if="board.upcoming.length" title="Next 7 days">
        <List>
          <ChoreRow v-for="c in board.upcoming" :key="c.id" :chore="c" :people="people" />
        </List>
      </Section>
    </template>
  </Page>
</template>
