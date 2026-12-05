<script setup lang="ts">
/**
 * A chore in a list: its title, who it's for, its schedule and when it's
 * due. Given `people`, a check button asks "who did it?": one tap on a
 * name records the completion, today; Skip moves it to the next occurrence.
 */
import { computed, ref } from 'vue'
import { router, usePage } from '@inertiajs/vue3'
import { Link } from '@adonisjs/inertia/vue'
import { Check, SkipForward, X } from '@lucide/vue'
import type { ChoreView, PersonOption } from '@shared/views'
import { urlFor } from '~/client'
import DueBadge from '~/components/due_badge.vue'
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
      <Link :href="urlFor('chores.show', { id: chore.id })" class="grid min-w-0 flex-1 gap-0.5">
        <span class="truncate font-medium">{{ chore.title }}</span>
        <span class="truncate text-sm text-muted-foreground">
          {{ chore.assignee?.name ?? 'Anyone' }} · {{ chore.scheduleText }}
        </span>
      </Link>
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
          <SkipForward /> Skip
        </Button>
      </div>
    </div>
  </div>
</template>
