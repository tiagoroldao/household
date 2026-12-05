<script setup lang="ts">
/**
 * The app shell: the page in a narrow column, a top bar with the app's
 * name, a link back to the hub and signing out, and a tab bar at the
 * bottom (Today, Chores, Categories, New), within reach of a thumb.
 */
import { CalendarCheck, ClipboardCheck, Folders, ListTodo, LogOut, Plus } from '@lucide/vue'
import { usePage } from '@inertiajs/vue3'
import FlashToasts from '~/components/flash_toasts.vue'
import NavLink from '~/components/nav_link.vue'

const page = usePage()

const tabClass =
  'flex flex-1 flex-col items-center gap-0.5 py-2 text-xs text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:text-primary [&_svg]:size-5'
</script>

<template>
  <header class="border-b bg-card">
    <div class="mx-auto flex max-w-xl items-center gap-3 px-4 py-3">
      <a href="/" class="flex items-center gap-2 font-semibold">
        <ClipboardCheck class="size-5 text-primary" /> Chores
      </a>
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
  <div class="mx-auto min-h-dvh max-w-xl px-4 pt-6 pb-28">
    <slot />
  </div>
  <nav
    class="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    aria-label="Main"
  >
    <div class="mx-auto flex max-w-xl">
      <NavLink route="chores.today" exact :class="tabClass"><CalendarCheck /> Today</NavLink>
      <NavLink route="chores.index" exact :class="tabClass"><ListTodo /> Chores</NavLink>
      <NavLink route="categories.index" exact :class="tabClass"><Folders /> Categories</NavLink>
      <NavLink route="chores.create" exact :class="tabClass"><Plus /> New</NavLink>
    </div>
  </nav>
  <FlashToasts />
</template>
