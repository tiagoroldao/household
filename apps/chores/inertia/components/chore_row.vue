<script setup lang="ts">
/**
 * A chore in a list: its title, who it's for, its schedule, category and
 * tags, and when it's due (with how much of its period has passed when
 * counted from when it was last done). A tag links to the chores with
 * that tag. Given `people`, a check button asks "who did it?": one tap on
 * a name records the completion, today; Skip (or "Not needed yet") moves
 * it on.
 */
import { computed, ref } from 'vue'
import { router, usePage } from '@inertiajs/vue3'
import { Link } from '@adonisjs/inertia/vue'
import { Check, SkipForward, X } from '@lucide/vue'
import type { ChoreView, PersonOption } from '@shared/views'
import { skipLabel } from '@shared/schedules'
import { urlFor } from '~/client'
import DueBadge from '~/components/due_badge.vue'
import DueWindow from '~/components/due_window.vue'
import Badge from '@household/ui/components/badge.vue'
import Button from '@household/ui/components/button.vue'
import ListRow from '@household/ui/components/list_row.vue'

const props = defineProps<{ chore: ChoreView; people?: PersonOption[] }>()

const page = usePage()
const open = ref(false)
const busy = ref(false)

/** The assignee first, then the member using the page, then everyone else */
const choices = computed(() => {
  const rank = (p: PersonOption) =>
    p.id === props.chore.assignee?.id ? 0 : p.id === page.props.member?.personId ? 1 : 2
  return [...(props.people ?? [])].sort((a, b) => rank(a) - rank(b))
})

const options = {
  preserveScroll: true,
  onStart: () => (busy.value = true),
  onFinish: () => {
    busy.value = false
    open.value = false
  },
}

function complete(personId: string) {
  router.post(urlFor('chores.complete', { id: props.chore.id }), { personId }, options)
}

function skip() {
  router.post(urlFor('chores.skip', { id: props.chore.id }), {}, options)
}
</script>

<template>
  <div>
    <ListRow>
      <div class="grid min-w-0 flex-1 gap-1">
        <Link :href="urlFor('chores.show', { id: chore.id })" class="grid min-w-0 gap-0.5">
          <span class="truncate font-medium">{{ chore.title }}</span>
          <span class="truncate text-sm text-muted-foreground">
            {{ chore.assignee?.name ?? 'Anyone' }} · {{ chore.scheduleText
            }}<template v-if="chore.category"> · {{ chore.category.name }}</template>
          </span>
        </Link>
        <DueWindow v-if="chore.window && !chore.archived" :chore="chore" />
        <div v-if="chore.tags.length" class="flex flex-wrap gap-1">
          <Link
            v-for="t in chore.tags"
            :key="t"
            :href="urlFor('chores.index', {}, { qs: { tag: t } })"
            :aria-label="`Chores tagged ${t}`"
          >
            <Badge variant="outline" class="hover:bg-muted">#{{ t }}</Badge>
          </Link>
        </div>
      </div>
      <DueBadge :chore="chore" />
      <Button
        v-if="people && chore.status !== 'done' && !chore.archived"
        variant="outline"
        size="icon"
        :aria-expanded="open"
        :aria-label="open ? 'Close' : `Mark ${chore.title} done`"
        @click="open = !open"
      >
        <X v-if="open" /><Check v-else />
      </Button>
    </ListRow>
    <div v-if="open" class="grid gap-2 border-t bg-muted/40 px-4 py-3">
      <span class="text-sm text-muted-foreground">Who did it?</span>
      <div class="flex flex-wrap items-center gap-2">
        <Button
          v-for="p in choices"
          :key="p.id"
          size="sm"
          :variant="p.id === chore.assignee?.id ? 'default' : 'secondary'"
          :disabled="busy"
          @click="complete(p.id)"
        >
          {{ p.name }}
        </Button>
        <Button
          v-if="chore.schedule.kind !== 'once'"
          size="sm"
          variant="ghost"
          class="ml-auto"
          :disabled="busy"
          @click="skip"
        >
          <SkipForward /> {{ skipLabel(chore.schedule) }}
        </Button>
      </div>
    </div>
  </div>
</template>
