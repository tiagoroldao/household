<script setup lang="ts">
/**
 * The app shell: the page in a narrow column (Basket is mostly used on a
 * phone) and the tab bar at the bottom.
 */
import { ChartLine, Ellipsis, ListChecks, ShoppingBasket } from '@lucide/vue'
import NavLink from '~/components/nav_link.vue'
import FlashToasts from '~/components/flash_toasts.vue'

const tabClass =
  'flex flex-1 flex-col items-center gap-0.5 py-2 text-xs text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:text-primary [&_svg]:size-5'
</script>

<template>
  <div class="mx-auto min-h-dvh max-w-xl px-4 pt-6 pb-28">
    <slot />
  </div>
  <nav
    class="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    aria-label="Main"
  >
    <div class="mx-auto flex max-w-xl">
      <NavLink route="dashboard.index" exact :class="tabClass"> <ShoppingBasket /> Shop </NavLink>
      <NavLink route="shopping_lists.index" :class="tabClass"><ListChecks /> Lists</NavLink>
      <NavLink route="products.index" :class="tabClass"><ChartLine /> Prices</NavLink>
      <NavLink route="settings.index" :class="tabClass"><Ellipsis /> More</NavLink>
    </div>
  </nav>
  <FlashToasts />
</template>
