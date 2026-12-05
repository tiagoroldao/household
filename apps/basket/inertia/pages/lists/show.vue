<script setup lang="ts">
/**
 * A shopping list: add items (suggesting catalogue products as you type),
 * tick them, go shopping with it, or see where it is cheapest.
 */
import { computed, ref } from 'vue'
import { router, useForm } from '@inertiajs/vue3'
import { Archive, ArchiveRestore, ShoppingCart, Trash2, X } from '@lucide/vue'
import type { ListStoreComparison, ProductRow, ShoppingListView } from '@shared/views'
import { urlFor } from '~/client'
import { money } from '~/lib/format'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Bar from '@household/ui/components/bar.vue'
import Button from '@household/ui/components/button.vue'
import Card from '@household/ui/components/card.vue'
import Checkbox from '@household/ui/components/checkbox.vue'
import EmptyState from '@household/ui/components/empty_state.vue'
import Input from '@household/ui/components/input.vue'
import List from '@household/ui/components/list.vue'
import ListRow from '@household/ui/components/list_row.vue'
import Section from '@household/ui/components/section.vue'

defineOptions({ layout: AppLayout })

const props = defineProps<{ list: ShoppingListView; comparison?: ListStoreComparison }>()

// ---------- adding items ----------
const form = useForm({ text: '', productId: null as number | null })
const suggestions = ref<ProductRow[]>([])
let timer: ReturnType<typeof setTimeout> | undefined

function onType() {
  clearTimeout(timer)
  timer = setTimeout(async () => {
    const q = form.text.trim()
    if (q.length < 2) return (suggestions.value = [])
    const res = await fetch(urlFor('products.search', {}, { qs: { q } }), {
      headers: { Accept: 'application/json' },
    })
    suggestions.value = res.ok ? await res.json() : []
  }, 200)
}
function add(product?: ProductRow) {
  if (product) {
    form.text = product.name
    form.productId = product.id
  }
  if (!form.text.trim()) return
  form.post(urlFor('list_items.store', { id: props.list.id }), {
    preserveScroll: true,
    onSuccess: () => {
      form.reset()
      suggestions.value = []
    },
  })
}

// ---------- items ----------
const opts = { preserveScroll: true }
const toggle = (id: number, checked: boolean) =>
  router.patch(urlFor('list_items.update', { id }), { checked }, opts)
const remove = (id: number) => router.delete(urlFor('list_items.destroy', { id }), opts)
const clearChecked = () =>
  router.post(urlFor('shopping_lists.clear_checked', { id: props.list.id }), {}, opts)
const archive = () =>
  router.patch(
    urlFor('shopping_lists.update', { id: props.list.id }),
    { archived: !props.list.archived },
    opts
  )
function destroy() {
  if (confirm('Delete this list?'))
    router.delete(urlFor('shopping_lists.destroy', { id: props.list.id }))
}
const goShopping = () => router.post(urlFor('trips.store'), { shoppingListId: props.list.id })

// ---------- where is it cheapest? ----------
const comparing = ref(false)
function compare() {
  comparing.value = true
  router.reload({ only: ['comparison'], onFinish: () => (comparing.value = false) })
}
const maxTotal = computed(() =>
  Math.max(1, ...(props.comparison?.stores ?? []).map((s) => s.total))
)
</script>

<template>
  <Page :title="list.name" :back="urlFor('shopping_lists.index')" back-label="Lists">
    <form class="relative mb-4" @submit.prevent="add()">
      <div class="flex gap-2">
        <Input
          v-model="form.text"
          placeholder="Add item…"
          autocomplete="off"
          :aria-invalid="!!form.errors.text"
          @input="onType"
        />
        <Button type="submit" :disabled="form.processing">Add</Button>
      </div>
      <List v-if="suggestions.length" class="absolute inset-x-0 top-12 z-10 shadow-lg">
        <ListRow
          v-for="p in suggestions"
          :key="p.id"
          as="button"
          type="button"
          class="w-full text-left"
          @click="add(p)"
        >
          {{ p.name }}<span v-if="p.brand" class="text-muted-foreground">· {{ p.brand }}</span>
        </ListRow>
      </List>
    </form>

    <List>
      <EmptyState v-if="!list.items.length"
        >Empty list. You can also ask your assistant to add things.</EmptyState
      >
      <ListRow v-for="item in list.items" :key="item.id">
        <Checkbox :model-value="item.checked" @update:model-value="toggle(item.id, !!$event)" />
        <div class="flex-1" :class="{ 'text-muted-foreground line-through': item.checked }">
          {{ item.text
          }}<span v-if="item.quantity" class="text-muted-foreground"> × {{ item.quantity }}</span>
          <div
            v-if="item.productName && item.productName !== item.text"
            class="text-sm text-muted-foreground"
          >
            → {{ item.productName }}
          </div>
          <div v-else-if="item.kindName" class="text-sm text-muted-foreground">
            → any {{ item.kindName }}
          </div>
        </div>
        <Button variant="ghost" size="icon" aria-label="Remove" @click="remove(item.id)"
          ><X
        /></Button>
      </ListRow>
    </List>

    <div class="mt-4 flex flex-wrap gap-2">
      <Button @click="goShopping"><ShoppingCart /> Go shopping</Button>
      <Button variant="outline" :disabled="comparing" @click="compare"
        >Where is it cheapest?</Button
      >
      <Button variant="ghost" @click="clearChecked">Clear checked</Button>
    </div>

    <Section v-if="comparison" title="Estimated cost by store">
      <p v-if="!comparison.stores.length" class="text-sm text-muted-foreground">
        No price data for these items yet.
        <span v-if="comparison.itemsNotLinked.length">
          Not linked to a product or kind: {{ comparison.itemsNotLinked.join(', ') }}. Ask your
          assistant to link them.
        </span>
      </p>
      <Card v-else class="grid gap-4">
        <div v-for="s in comparison.stores" :key="s.storeId" class="grid gap-1">
          <div class="flex justify-between gap-2">
            <span>{{ s.store }}</span>
            <span class="tabular">
              {{ money(s.total) }}
              <span class="text-sm text-muted-foreground">({{ s.coverage }} items)</span>
            </span>
          </div>
          <Bar :value="s.total" :max="maxTotal" />
        </div>
        <p
          v-if="Object.keys(comparison.splitPlan.byStore).length > 1"
          class="text-sm text-muted-foreground"
        >
          Cheapest if you split: {{ money(comparison.splitPlan.total) }}:
          <span v-for="(items, store) in comparison.splitPlan.byStore" :key="store">
            {{ store }}: {{ items.map((i) => i.product).join(', ') }}.
          </span>
        </p>
        <p v-if="comparison.itemsNotLinked.length" class="text-sm text-muted-foreground">
          Not linked to a product or kind: {{ comparison.itemsNotLinked.join(', ') }}
        </p>
        <p v-if="comparison.withoutPrices.length" class="text-sm text-muted-foreground">
          No price history for: {{ comparison.withoutPrices.join(', ') }}
        </p>
        <p class="text-xs text-muted-foreground">{{ comparison.note }}</p>
      </Card>
    </Section>

    <div class="mt-10 flex gap-2">
      <Button variant="ghost" @click="archive">
        <ArchiveRestore v-if="list.archived" /><Archive v-else />
        {{ list.archived ? 'Unarchive' : 'Archive' }}
      </Button>
      <Button variant="ghost" class="text-destructive" @click="destroy"
        ><Trash2 /> Delete list</Button
      >
    </div>
  </Page>
</template>
