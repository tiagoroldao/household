<script setup lang="ts">
/**
 * Home: snap a receipt (a new Trip, filled in later by the LLM) or start
 * a trip with a list, recent price changes, and the trips.
 */
import { ref } from 'vue'
import { Head } from '@inertiajs/vue3'
import { Form, Link } from '@adonisjs/inertia/vue'
import { Camera, ShoppingCart } from '@lucide/vue'
import type { PriceChange, ShoppingListSummary, StoreView, TripSummary } from '@shared/views'
import { urlFor } from '~/client'
import { formatDate, money, perUnit } from '~/lib/format'
import AppLayout from '~/layouts/app.vue'
import Button from '@household/ui/components/button.vue'
import Card from '@household/ui/components/card.vue'
import EmptyState from '@household/ui/components/empty_state.vue'
import Field from '@household/ui/components/field.vue'
import List from '@household/ui/components/list.vue'
import ListRow from '@household/ui/components/list_row.vue'
import Section from '@household/ui/components/section.vue'
import Select from '@household/ui/components/select.vue'
import PriceDelta from '~/components/price_delta.vue'
import ReceiptCapture from '~/components/receipt_capture.vue'
import StatusBadge from '~/components/status_badge.vue'

defineOptions({ layout: AppLayout })

const props = defineProps<{
  trips: TripSummary[]
  priceChanges: PriceChange[]
  lists: ShoppingListSummary[]
  stores: StoreView[]
}>()

const starting = ref(false)
const storeId = ref<number | null>(null)
const shoppingListId = ref<number | null>(props.lists[0]?.id ?? null)
</script>

<template>
  <Head title="Shop" />
  <h1 class="mb-6 text-2xl font-semibold tracking-tight">Basket</h1>

  <div class="grid gap-3">
    <ReceiptCapture v-slot="{ open, uploading }" :url="urlFor('trips.store')">
      <Button size="lg" :disabled="uploading" @click="open">
        <Camera /> {{ uploading ? 'Uploading…' : 'Snap a receipt' }}
      </Button>
    </ReceiptCapture>

    <Button v-if="!starting" variant="outline" size="lg" @click="starting = true">
      <ShoppingCart /> Start a shopping trip
    </Button>
    <Card v-else>
      <Form v-slot="{ processing }" route="trips.store" class="grid gap-4">
        <Field label="Store" for="storeId" hint="Optional: the receipt will tell">
          <Select
            id="storeId"
            v-model="storeId"
            name="storeId"
            placeholder="—"
            :options="stores.map((s) => ({ value: s.id, label: s.name }))"
          />
        </Field>
        <Field label="Shopping list" for="shoppingListId">
          <Select
            id="shoppingListId"
            v-model="shoppingListId"
            name="shoppingListId"
            placeholder="—"
            :options="
              lists.map((l) => ({ value: l.id, label: `${l.name} (${l.openCount} to buy)` }))
            "
          />
        </Field>
        <div class="flex gap-2">
          <Button type="submit" :disabled="processing">Start</Button>
          <Button type="button" variant="ghost" @click="starting = false">Cancel</Button>
        </div>
      </Form>
    </Card>
  </div>

  <Section v-if="priceChanges.length" title="Price changes">
    <List>
      <ListRow
        v-for="c in priceChanges"
        :key="`${c.productId}-${c.store}`"
        :as="Link"
        :href="urlFor('products.show', { id: c.productId })"
      >
        <div class="min-w-0 flex-1">
          <div class="truncate">{{ c.product }}</div>
          <div class="text-sm text-muted-foreground">
            {{ c.store }} · {{ formatDate(c.toDate) }}<span v-if="c.promoInvolved"> · promo</span>
          </div>
        </div>
        <div class="text-right text-sm">
          <PriceDelta :pct="c.changePct" />
          <div class="text-muted-foreground tabular">
            {{ money(c.from) }} → {{ perUnit(c.to, c.per) }}
          </div>
        </div>
      </ListRow>
    </List>
  </Section>

  <Section title="Shopping trips">
    <List>
      <EmptyState v-if="!trips.length">No trips yet. Snap your first receipt!</EmptyState>
      <ListRow v-for="t in trips" :key="t.id" :as="Link" :href="urlFor('trips.show', { id: t.id })">
        <div class="min-w-0 flex-1">
          <div class="truncate">{{ t.storeName ?? t.title ?? 'Unknown store' }}</div>
          <div class="text-sm text-muted-foreground">
            {{ formatDate(t.date) }} · {{ t.itemCount }} items · {{ t.receiptCount }} receipt(s)
          </div>
        </div>
        <div class="grid justify-items-end gap-1">
          <span class="tabular">{{ money(t.totalAmount, t.currency) }}</span>
          <StatusBadge :status="t.status" />
        </div>
      </ListRow>
    </List>
  </Section>
</template>
