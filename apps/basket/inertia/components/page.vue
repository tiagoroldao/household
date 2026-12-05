<script setup lang="ts">
/**
 * The frame of a page: document title, an optional back link, the heading
 * with a line under it, and actions beside it.
 */
import { Head } from '@inertiajs/vue3'
import { Link } from '@adonisjs/inertia/vue'
import { ChevronLeft } from '@lucide/vue'

withDefaults(defineProps<{ title: string; back?: string; backLabel?: string }>(), {
  back: undefined,
  backLabel: 'Back',
})
</script>

<template>
  <Head :title="title" />
  <header class="mb-6 grid gap-1">
    <Link
      v-if="back"
      :href="back"
      class="-ml-1 inline-flex w-fit items-center text-sm text-muted-foreground hover:text-foreground"
    >
      <ChevronLeft class="size-4" /> {{ backLabel }}
    </Link>
    <div class="flex items-start justify-between gap-3">
      <h1 class="text-2xl font-semibold tracking-tight">{{ title }}</h1>
      <div v-if="$slots.actions" class="flex shrink-0 items-center gap-2">
        <slot name="actions" />
      </div>
    </div>
    <div v-if="$slots.subtitle" class="text-sm text-muted-foreground"><slot name="subtitle" /></div>
  </header>
  <slot />
</template>
