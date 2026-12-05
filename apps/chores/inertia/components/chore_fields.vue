<script setup lang="ts">
/**
 * The fields of the chore form (new and edit): title, assignee, the
 * schedule picker (a kind, then that kind's fields), the next due day and
 * notes. Values live here; the surrounding Form reads them by name.
 */
import { reactive, watch } from 'vue'
import type { ChoreView, PersonOption } from '@shared/views'
import {
  SCHEDULE_KIND_LABELS,
  SCHEDULE_KINDS,
  WEEKDAY_LABELS,
  WEEKDAYS,
  type Weekday,
} from '@shared/schedules'
import Checkbox from '@household/ui/components/checkbox.vue'
import Field from '@household/ui/components/field.vue'
import Input from '@household/ui/components/input.vue'
import Select from '@household/ui/components/select.vue'
import Textarea from '@household/ui/components/textarea.vue'

const props = defineProps<{
  chore: ChoreView | null
  people: PersonOption[]
  today: string
  errors: Partial<Record<string, string>>
}>()

const s = props.chore?.schedule
const form = reactive({
  title: props.chore?.title ?? '',
  notes: props.chore?.notes ?? '',
  assignee: (props.chore?.assignee?.id ?? null) as string | number | boolean | null,
  scheduleKind: (s?.kind ?? 'weekly') as string | number | boolean | null,
  onceDay: (s?.kind === 'once' ? s.day : props.today) as string | number | null,
  intervalDays: (s?.kind === 'interval' ? s.days : 3) as string | number | null,
  weekdays: Object.fromEntries(
    WEEKDAYS.map((w) => [w, s?.kind === 'weekly' && s.weekdays.includes(w)])
  ) as Record<Weekday, boolean>,
  dayOfMonth: (s?.kind === 'monthly' ? s.dayOfMonth : 1) as string | number | null,
  nextDue: (props.chore?.nextDue ?? '') as string | number | null,
})

// A changed schedule decides the next due day again, unless one is picked after
watch(
  () => [
    form.scheduleKind,
    form.intervalDays,
    form.dayOfMonth,
    ...WEEKDAYS.map((w) => form.weekdays[w]),
  ],
  () => (form.nextDue = '')
)

const kinds = SCHEDULE_KINDS.map((k) => ({ value: k, label: SCHEDULE_KIND_LABELS[k] }))
const assignees = props.people.map((p) => ({ value: p.id, label: p.name }))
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

    <Field
      v-else-if="form.scheduleKind === 'interval'"
      label="Every how many days"
      for="intervalDays"
      hint="Counted from when it was last done"
      :error="errors.intervalDays"
    >
      <Input
        id="intervalDays"
        v-model="form.intervalDays"
        name="intervalDays"
        type="number"
        min="1"
        max="365"
        :aria-invalid="!!errors.intervalDays"
      />
    </Field>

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
      v-if="form.scheduleKind !== 'once'"
      label="Next due"
      for="nextDue"
      hint="Leave empty to follow the schedule"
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
