<script setup lang="ts">
/** The catalogue by category, or search results */
import { computed, ref } from 'vue'
import { router } from '@inertiajs/vue3'
import { Link } from '@adonisjs/inertia/vue'
import { ChevronRight, Search } from '@lucide/vue'
import type { ProductRow } from '@shared/views'
import { urlFor } from '~/client'
import { formatDate } from '~/lib/format'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import EmptyState from '@household/ui/components/empty_state.vue'
import Input from '@household/ui/components/input.vue'
import List from '@household/ui/components/list.vue'
import ListRow from '@household/ui/components/list_row.vue'
import Section from '@household/ui/components/section.vue'

defineOptions({ layout: AppLayout })

const props = defineProps<{ products: ProductRow[]; query: string }>()

const q = ref(props.query)
let timer: ReturnType<typeof setTimeout> | undefined
function onType() {
  clearTimeout(timer)
  timer = setTimeout(() => {
    router.get(urlFor('products.index'), q.value ? { q: q.value } : {}, {
      preserveState: true,
      replace: true,
      only: ['products', 'query'],
    })
  }, 250)
}

const groups = computed(() => {
  if (props.query) return { Results: props.products }
  const out: Record<string, ProductRow[]> = {}
  for (const p of props.products) (out[p.category ?? 'Uncategorized'] ??= []).push(p)
  return out
})
</script>

<template>
  <Page title="Products & prices">
    <Link
      :href="urlFor('kinds.index')"
      class="text-sm text-muted-foreground underline-offset-4 hover:underline"
    >
      Compare by kind →
    </Link>
    <div class="relative">
      <Search class="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
      <Input
        v-model="q"
        type="search"
        placeholder="Search products…"
        class="pl-9"
        @input="onType"
      />
    </div>
    <EmptyState v-if="!products.length">
      {{ query ? 'Nothing matches.' : "No products yet: they're created from parsed receipts." }}
    </EmptyState>
    <Section v-for="(items, category) in groups" :key="category" :title="String(category)">
      <List>
        <ListRow
          v-for="p in items"
          :key="p.id"
          :as="Link"
          :href="urlFor('products.show', { id: p.id })"
        >
          <div class="min-w-0 flex-1">
            <div class="truncate">
              {{ p.name }}<span v-if="p.brand" class="text-muted-foreground"> · {{ p.brand }}</span>
            </div>
            <div class="text-sm text-muted-foreground">
              <span v-if="p.kindName">{{ p.kindName }} · </span>
              <span v-if="p.sizeValue">{{ p.sizeValue }}{{ p.sizeUnit }} · </span>bought
              {{ p.purchaseCount }}×
              <span v-if="p.lastBought">, last {{ formatDate(p.lastBought) }}</span>
            </div>
          </div>
          <ChevronRight class="size-4 text-muted-foreground" />
        </ListRow>
      </List>
    </Section>
  </Page>
</template>
