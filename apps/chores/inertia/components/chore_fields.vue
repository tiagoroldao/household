<script setup lang="ts">
/**
 * The fields of the chore form (new and edit): title, assignee, category,
 * tags, the schedule picker (a kind, then that kind's fields), when it
 * needs attention, the next due day and notes. Values live here; the
 * surrounding Form reads them by name.
 */
import { computed, reactive, watch } from 'vue'
import type { CategoryView, ChoreView, PersonOption } from '@shared/views'
import {
  EVERY_MAX,
  EVERY_UNIT_LABELS,
  EVERY_UNITS,
  MAX_NOTICE_DAYS,
  SCHEDULE_KIND_LABELS,
  SCHEDULE_KINDS,
  WEEKDAY_LABELS,
  WEEKDAYS,
  defaultNoticeDays,
  type EveryUnit,
  type Schedule,
  type Weekday,
} from '@shared/schedules'
import { MAX_TAGS, parseTags } from '@shared/tags'
import Checkbox from '@household/ui/components/checkbox.vue'
import Field from '@household/ui/components/field.vue'
import Input from '@household/ui/components/input.vue'
import Select from '@household/ui/components/select.vue'
import Textarea from '@household/ui/components/textarea.vue'
import NoticeToggle from '~/components/notice_toggle.vue'

const props = defineProps<{
  chore: ChoreView | null
  people: PersonOption[]
  categories: CategoryView[]
  /** Tags in use, for suggestions */
  tags: string[]
  today: string
  errors: Partial<Record<string, string>>
}>()

const s = props.chore?.schedule
const form = reactive({
  title: props.chore?.title ?? '',
  notes: props.chore?.notes ?? '',
  assignee: (props.chore?.assignee?.id ?? null) as string | number | boolean | null,
  categoryId: (props.chore?.category?.id ?? null) as string | number | boolean | null,
  tags: props.chore?.tags.join(', ') ?? '',
  scheduleKind: (s?.kind ?? 'weekly') as string | number | boolean | null,
  onceDay: (s?.kind === 'once' ? s.day : props.today) as string | number | null,
  everyCount: (s?.kind === 'every' ? s.count : 2) as string | number | null,
  everyUnit: (s?.kind === 'every' ? s.unit : 'weeks') as string | number | boolean | null,
  fromLastDone: s?.kind === 'every' ? s.fromLastDone : false,
  lastDone: '' as string | number | null,
  weekdays: Object.fromEntries(
    WEEKDAYS.map((w) => [w, s?.kind === 'weekly' && s.weekdays.includes(w)])
  ) as Record<Weekday, boolean>,
  dayOfMonth: (s?.kind === 'monthly' ? s.dayOfMonth : 1) as string | number | null,
  notice: (props.chore?.noticeDays ? 'before' : 'due') as 'due' | 'before',
  noticeDays: (props.chore?.noticeDays || '') as string | number | null,
  nextDue: (props.chore?.nextDue ?? '') as string | number | null,
})

const isEvery = computed(() => form.scheduleKind === 'every')
const countsFromLastDone = computed(() => isEvery.value && form.fromLastDone)

/** The schedule as the fields stand, for the notice offered by default */
const schedule = computed((): Schedule | null => {
  if (!isEvery.value) return null
  const count = Number(form.everyCount)
  const unit = form.everyUnit as EveryUnit
  return count > 0 ? { kind: 'every', count, unit, fromLastDone: form.fromLastDone } : null
})

// A changed schedule decides the next due day again, unless one is picked after
watch(
  () => [
    form.scheduleKind,
    form.everyCount,
    form.everyUnit,
    form.fromLastDone,
    form.dayOfMonth,
    ...WEEKDAYS.map((w) => form.weekdays[w]),
  ],
  () => (form.nextDue = '')
)

// "Before" starts from the last fifth of the period, or a day
watch(
  () => form.notice,
  (notice) => {
    if (notice === 'before' && !Number(form.noticeDays)) {
      form.noticeDays = schedule.value ? defaultNoticeDays(schedule.value) : 1
    }
  }
)

/** Suggestions completing the tag being typed, after the ones already there */
const tagSuggestions = computed(() => {
  const text = String(form.tags ?? '')
  const cut = text.lastIndexOf(',')
  const before = cut === -1 ? '' : `${text.slice(0, cut + 1)} `
  const typed = parseTags(text.slice(0, cut + 1))
  return props.tags.filter((t) => !typed.includes(t)).map((t) => `${before}${t}`)
})

const kinds = SCHEDULE_KINDS.map((k) => ({ value: k, label: SCHEDULE_KIND_LABELS[k] }))
const units = EVERY_UNITS.map((u) => ({ value: u, label: EVERY_UNIT_LABELS[u] }))
const assignees = props.people.map((p) => ({ value: p.id, label: p.name }))
const categoryOptions = props.categories.map((c) => ({ value: c.id, label: c.name }))

const nextDueHint = computed(() => {
  if (!isEvery.value) return 'Leave empty to follow the schedule'
  if (form.fromLastDone) return 'Leave empty to count from when it was last done (or today)'
  return 'The rhythm counts from this day; leave empty to start today'
})
</script>

<template>
  <div class="grid gap-4">
    <Field label="Chore" for="title" :error="errors.title">
      <Input
        id="title"
        v-model="form.title"
        name="title"
        placeholder="e.g. Take out the bins"
        :aria-invalid="!!errors.title"
      />
    </Field>

    <Field label="Who does it" for="assignee" :error="errors.assignee">
      <Select
        id="assignee"
        v-model="form.assignee"
        name="assignee"
        placeholder="Anyone"
        :options="assignees"
        :aria-invalid="!!errors.assignee"
      />
    </Field>

    <div class="grid grid-cols-2 gap-3">
      <Field label="Category" for="categoryId" :error="errors.categoryId">
        <Select
          id="categoryId"
          v-model="form.categoryId"
          name="categoryId"
          placeholder="None"
          :options="categoryOptions"
          :aria-invalid="!!errors.categoryId"
        />
      </Field>
      <Field
        label="Tags"
        for="tags"
        :hint="`Comma-separated, up to ${MAX_TAGS}`"
        :error="errors.tags"
      >
        <Input
          id="tags"
          v-model="form.tags"
          name="tags"
          list="tag-suggestions"
          autocomplete="off"
          placeholder="e.g. outside"
          :aria-invalid="!!errors.tags"
        />
        <datalist id="tag-suggestions">
          <option v-for="t in tagSuggestions" :key="t" :value="t" />
        </datalist>
      </Field>
    </div>

    <Field label="When" for="scheduleKind" :error="errors.scheduleKind">
      <Select id="scheduleKind" v-model="form.scheduleKind" name="scheduleKind" :options="kinds" />
    </Field>

    <Field v-if="form.scheduleKind === 'once'" label="On" for="onceDay" :error="errors.onceDay">
      <Input
        id="onceDay"
        v-model="form.onceDay"
        name="onceDay"
        type="date"
        :aria-invalid="!!errors.onceDay"
      />
    </Field>

    <template v-else-if="isEvery">
      <div class="grid grid-cols-2 gap-3">
        <Field label="Every" for="everyCount" :error="errors.everyCount">
          <Input
            id="everyCount"
            v-model="form.everyCount"
            name="everyCount"
            type="number"
            min="1"
            :max="EVERY_MAX[form.everyUnit as EveryUnit] ?? 365"
            :aria-invalid="!!errors.everyCount"
          />
        </Field>
        <Field label="Unit" for="everyUnit" :error="errors.everyUnit">
          <Select id="everyUnit" v-model="form.everyUnit" name="everyUnit" :options="units" />
        </Field>
      </div>
      <label class="flex items-start gap-2 text-sm">
        <Checkbox v-model="form.fromLastDone" name="fromLastDone" value="true" class="mt-0.5" />
        <span>
          Count from when it was last done
          <span class="block text-muted-foreground">
            {{
              form.fromLastDone
                ? 'Done late or early, the next time counts from that day.'
                : 'A regular rhythm on the calendar: done late, it stays on its days.'
            }}
          </span>
        </span>
      </label>
      <Field
        v-if="countsFromLastDone && !chore"
        label="Last done"
        for="lastDone"
        hint="If you know; it is then due one period after. Empty: due today"
        :error="errors.lastDone"
      >
        <Input
          id="lastDone"
          v-model="form.lastDone"
          name="lastDone"
          type="date"
          :max="today"
          :aria-invalid="!!errors.lastDone"
        />
      </Field>
    </template>

    <Field
      v-else-if="form.scheduleKind === 'weekly'"
      label="On"
      :error="errors.weekdays ?? errors['weekdays.0']"
    >
      <div class="flex flex-wrap gap-3">
        <label v-for="w in WEEKDAYS" :key="w" class="flex items-center gap-1.5 text-sm">
          <Checkbox v-model="form.weekdays[w]" name="weekdays[]" :value="w" />
          {{ WEEKDAY_LABELS[w] }}
        </label>
      </div>
    </Field>

    <Field
      v-else-if="form.scheduleKind === 'monthly'"
      label="Day of the month"
      for="dayOfMonth"
      hint="The month's last day when it is shorter"
      :error="errors.dayOfMonth"
    >
      <Input
        id="dayOfMonth"
        v-model="form.dayOfMonth"
        name="dayOfMonth"
        type="number"
        min="1"
        max="31"
        :aria-invalid="!!errors.dayOfMonth"
      />
    </Field>

    <Field
      label="Needs attention"
      for="noticeDays"
      hint="Shown with what needs doing from then on"
      :error="errors.noticeDays ?? errors.notice"
    >
      <div class="flex flex-wrap items-center gap-3">
        <NoticeToggle v-model="form.notice" name="notice" />
        <label v-if="form.notice === 'before'" class="flex items-center gap-2 text-sm">
          <Input
            id="noticeDays"
            v-model="form.noticeDays"
            name="noticeDays"
            type="number"
            min="1"
            :max="MAX_NOTICE_DAYS"
            class="w-20"
            :aria-invalid="!!errors.noticeDays"
          />
          days before
        </label>
      </div>
    </Field>

    <Field
      v-if="form.scheduleKind !== 'once'"
      label="Next due"
      for="nextDue"
      :hint="nextDueHint"
      :error="errors.nextDue"
    >
      <Input
        id="nextDue"
        v-model="form.nextDue"
        name="nextDue"
        type="date"
        :aria-invalid="!!errors.nextDue"
      />
    </Field>

    <Field label="Notes" for="notes" :error="errors.notes">
      <Textarea id="notes" v-model="form.notes" name="notes" rows="3" />
    </Field>
  </div>
</template>
