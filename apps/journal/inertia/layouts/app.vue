<script setup lang="ts">
/**
 * The app shell: the page in a narrow column, a top bar with the app's
 * name, its sections, a link back to the hub and signing out.
 */
import { BookOpen, LogOut } from '@lucide/vue'
import { usePage } from '@inertiajs/vue3'
import FlashToasts from '~/components/flash_toasts.vue'
import NavLink from '~/components/nav_link.vue'

const page = usePage()
const navClass = 'text-muted-foreground hover:text-foreground aria-[current=page]:text-foreground'
</script>

<template>
  <header class="border-b bg-card">
    <div class="mx-auto flex max-w-xl items-center gap-3 px-4 py-3">
      <a href="/" class="flex items-center gap-2 font-semibold">
        <BookOpen class="size-5 text-primary" /> Journal
      </a>
      <nav v-if="page.props.member" class="flex items-center gap-3 text-sm">
        <NavLink route="entries.index" exact :class="navClass">Entries</NavLink>
        <NavLink route="threads.index" :class="navClass">Threads</NavLink>
        <NavLink route="access_log.index" :class="navClass">Access log</NavLink>
      </nav>
      <a
        :href="page.props.hubUrl"
        class="ml-auto text-sm text-muted-foreground hover:text-foreground"
      >
        Household
      </a>
      <form v-if="page.props.member" method="post" action="/auth/logout" class="flex">
        <input type="hidden" name="_csrf" :value="page.props.csrfToken" />
        <button
          type="submit"
          class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          :title="`Sign out ${page.props.member.name ?? ''}`"
        >
          <LogOut class="size-4" />
        </button>
      </form>
    </div>
  </header>
  <div class="mx-auto min-h-dvh max-w-xl px-4 pt-6 pb-16">
    <slot />
  </div>
  <FlashToasts />
</template>
