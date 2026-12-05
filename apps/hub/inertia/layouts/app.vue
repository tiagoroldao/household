<script setup lang="ts">
/** The hub's shell: the household's name, its sections, signing out */
import { House, LogOut } from '@lucide/vue'
import { Form } from '@adonisjs/inertia/vue'
import { usePage } from '@inertiajs/vue3'
import NavLink from '~/components/nav_link.vue'
import FlashToasts from '~/components/flash_toasts.vue'
import SecretOnce from '~/components/secret_once.vue'

const page = usePage()
const linkClass =
  'text-sm text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:text-foreground aria-[current=page]:font-medium'
</script>

<template>
  <header class="border-b bg-card">
    <div class="mx-auto flex max-w-2xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
      <NavLink route="home" exact class="flex items-center gap-2 font-semibold">
        <House class="size-5 text-primary" /> {{ page.props.household }}
      </NavLink>
      <nav class="flex gap-4" aria-label="Main">
        <NavLink route="people.index" :class="linkClass">People</NavLink>
        <NavLink route="access.index" :class="linkClass">Access</NavLink>
        <NavLink v-if="page.props.member?.isAdmin" route="apps.index" :class="linkClass"
          >Apps</NavLink
        >
        <NavLink v-if="page.props.member?.isAdmin" route="clients.index" :class="linkClass">
          Clients
        </NavLink>
      </nav>
      <Form route="session.destroy" class="ml-auto flex">
        <button
          type="submit"
          class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <LogOut class="size-4" /> Sign out
        </button>
      </Form>
    </div>
  </header>
  <div class="mx-auto min-h-dvh max-w-2xl px-4 pt-6 pb-16">
    <SecretOnce />
    <slot />
  </div>
  <FlashToasts />
</template>
