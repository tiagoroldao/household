<script setup lang="ts">
/** A chore: its schedule and next due day, marking it done or skipping it, its history */
import { ref } from 'vue'
import { router, usePage } from '@inertiajs/vue3'
import { Form, Link } from '@adonisjs/inertia/vue'
import { Archive, ArchiveRestore, Check, Pencil, SkipForward, Trash } from '@lucide/vue'
import type { ChoreDetailView, PersonOption } from '@shared/views'
import { formatDay } from '@shared/days'
import { describeNotice, skipLabel } from '@shared/schedules'
import { urlFor } from '~/client'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import DueBadge from '~/components/due_badge.vue'
import DueWindow from '~/components/due_window.vue'
import Badge from '@household/ui/components/badge.vue'
import Button from '@household/ui/components/button.vue'
import Card from '@household/ui/components/card.vue'
import EmptyState from '@household/ui/components/empty_state.vue'
import Field from '@household/ui/components/field.vue'
import Input from '@household/ui/components/input.vue'
import List from '@household/ui/components/list.vue'
import ListRow from '@household/ui/components/list_row.vue'
import Section from '@household/ui/components/section.vue'
import Select from '@household/ui/components/select.vue'

defineOptions({ layout: AppLayout })

const props = defineProps<{ chore: ChoreDetailView; people: PersonOption[]; today: string }>()

const page = usePage()
const doneBy = ref<string | number | boolean | null>(
  props.chore.assignee?.id ?? page.props.member?.personId ?? props.people[0]?.id ?? null
)
const doneOn = ref<string | number | null>(props.today)

function destroy() {
  if (confirm(`Delete “${props.chore.title}” and its whole history? Archiving keeps it.`)) {
    router.delete(urlFor('chores.destroy', { id: props.chore.id }))
  }
}
</script>

<template>
  <Page :title="chore.title" :back="urlFor('chores.index')" back-label="Chores">
    <template #subtitle>{{ chore.assignee?.name ?? 'Anyone' }} · {{ chore.scheduleText }}</template>
    <template #actions>
      <Button
        :as="Link"
        route="chores.edit"
        :params="{ id: chore.id }"
        variant="ghost"
        size="icon"
        aria-label="Edit"
      >
        <Pencil />
      </Button>
    </template>

    <Card class="grid gap-2 text-sm">
      <div class="flex items-center justify-between gap-2">
        <span class="text-muted-foreground">Next due</span>
        <span class="flex items-center gap-2">
          <span v-if="chore.nextDue">{{ formatDay(chore.nextDue) }}</span>
          <DueBadge :chore="chore" />
        </span>
      </div>
      <div class="flex items-center justify-between gap-2">
        <span class="text-muted-foreground">Last done</span>
        <span v-if="chore.lastDone">
          {{ formatDay(chore.lastDone.day)
          }}<template v-if="chore.lastDone.by"> by {{ chore.lastDone.by.name }}</template>
        </span>
        <span v-else>never</span>
      </div>
      <DueWindow v-if="chore.window && !chore.archived" :chore="chore" />
      <div class="flex items-center justify-between gap-2">
        <span class="text-muted-foreground">Needs attention</span>
        <span>{{ describeNotice(chore.noticeDays) }}</span>
      </div>
      <div class="flex items-center justify-between gap-2">
        <span class="text-muted-foreground">Category</span>
        <Link
          v-if="chore.category"
          :href="urlFor('chores.index', {}, { qs: { category: String(chore.category.id) } })"
          class="hover:underline"
        >
          {{ chore.category.name }}
        </Link>
        <span v-else>none</span>
      </div>
      <div v-if="chore.tags.length" class="flex items-start justify-between gap-2">
        <span class="text-muted-foreground">Tags</span>
        <span class="flex flex-wrap justify-end gap-1">
          <Link
            v-for="t in chore.tags"
            :key="t"
            :href="urlFor('chores.index', {}, { qs: { tag: t } })"
            :aria-label="`Chores tagged ${t}`"
          >
            <Badge variant="outline" class="hover:bg-muted">#{{ t }}</Badge>
          </Link>
        </span>
      </div>
      <p v-if="chore.notes" class="border-t pt-2 whitespace-pre-line">{{ chore.notes }}</p>
    </Card>

    <Section v-if="!chore.archived && chore.status !== 'done'" title="Mark done">
      <Card>
        <Form
          v-slot="{ errors, processing }"
          route="chores.complete"
          :params="{ id: chore.id }"
          class="grid gap-3"
          :options="{ preserveScroll: true }"
          reset-on-success
        >
          <div class="grid grid-cols-2 gap-3">
            <Field label="Who did it" for="personId" :error="errors.personId">
              <Select
                id="personId"
                v-model="doneBy"
                name="personId"
                :options="people.map((p) => ({ value: p.id, label: p.name }))"
                :aria-invalid="!!errors.personId"
              />
            </Field>
            <Field label="When" for="day" :error="errors.day">
              <Input
                id="day"
                v-model="doneOn"
                name="day"
                type="date"
                :max="today"
                :aria-invalid="!!errors.day"
              />
            </Field>
          </div>
          <Field label="Note" for="note" :error="errors.note">
            <Input id="note" name="note" placeholder="Optional" />
          </Field>
          <div class="flex gap-2">
            <Button type="submit" :disabled="processing"><Check /> Done</Button>
            <Button
              v-if="chore.schedule.kind !== 'once'"
              type="button"
              variant="outline"
              :disabled="processing"
              @click="
                router.post(urlFor('chores.skip', { id: chore.id }), {}, { preserveScroll: true })
              "
            >
              <SkipForward />
              {{
                skipLabel(chore.schedule) === 'Skip' ? 'Skip this time' : skipLabel(chore.schedule)
              }}
            </Button>
          </div>
        </Form>
      </Card>
    </Section>

    <Section title="History">
      <List>
        <EmptyState v-if="!chore.history.length">Not done yet.</EmptyState>
        <ListRow v-for="h in chore.history" :key="h.id">
          <div class="grid flex-1 gap-0.5">
            <span>{{ h.by.name }}</span>
            <span v-if="h.note" class="text-sm text-muted-foreground">{{ h.note }}</span>
          </div>
          <span class="text-sm text-muted-foreground">{{ formatDay(h.day) }}</span>
        </ListRow>
      </List>
    </Section>

    <Section>
      <div class="flex flex-wrap gap-2">
        <Form route="chores.archive" :params="{ id: chore.id }">
          <input type="hidden" name="archived" :value="chore.archived ? 'false' : 'true'" />
          <Button type="submit" variant="outline" size="sm">
            <template v-if="chore.archived"><ArchiveRestore /> Restore</template>
            <template v-else><Archive /> Archive</template>
          </Button>
        </Form>
        <Button variant="ghost" size="sm" class="text-destructive" @click="destroy">
          <Trash /> Delete
        </Button>
      </div>
      <p class="font-mono text-xs text-muted-foreground">{{ chore.uri }}</p>
    </Section>
  </Page>
</template>
