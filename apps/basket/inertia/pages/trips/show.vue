<script setup lang="ts">
/**
 * A Trip: its shopping list to tick off in the store, its receipt photos,
 * the lines the LLM read with their price report, and its details. While
 * a receipt waits to be parsed the page refreshes itself.
 */
import { computed, ref, watch } from 'vue'
import { router, useForm, usePoll } from '@inertiajs/vue3'
import { Link } from '@adonisjs/inertia/vue'
import { Camera, Check, RefreshCw, Trash2 } from '@lucide/vue'
import type {
  ShoppingListSummary,
  ShoppingListView,
  StoreView,
  TripPriceReport,
  TripReportLine,
  TripView,
} from '@shared/views'
import { urlFor } from '~/client'
import { formatDate, money } from '~/lib/format'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Button from '@household/ui/components/button.vue'
import Card from '@household/ui/components/card.vue'
import Checkbox from '@household/ui/components/checkbox.vue'
import Field from '@household/ui/components/field.vue'
import Input from '@household/ui/components/input.vue'
import List from '@household/ui/components/list.vue'
import ListRow from '@household/ui/components/list_row.vue'
import Section from '@household/ui/components/section.vue'
import Select from '@household/ui/components/select.vue'
import Textarea from '@household/ui/components/textarea.vue'
import PriceDelta from '~/components/price_delta.vue'
import ReceiptCapture from '~/components/receipt_capture.vue'
import StatusBadge from '~/components/status_badge.vue'

defineOptions({ layout: AppLayout })

const props = defineProps<{
  trip: TripView
  report: TripPriceReport | null
  shoppingList: ShoppingListView | null
  stores: StoreView[]
  lists: ShoppingListSummary[]
}>()

// Refresh while the LLM may be parsing
const { start, stop } = usePoll(
  15000,
  { only: ['trip', 'report', 'shoppingList'] },
  { autoStart: false }
)
watch(
  () => props.trip.status,
  (status) => (status === 'to_parse' ? start() : stop()),
  { immediate: true }
)

const reportByPurchase = computed(
  () => new Map<number, TripReportLine>((props.report?.lines ?? []).map((l) => [l.purchaseId, l]))
)
/** "12% cheaper at Cadoro, its own brand Consiglia": what the line was compared with */
function cheaperElsewhere(best: NonNullable<TripReportLine['bestElsewhere']>) {
  const at = `${best.diffPct}% cheaper at ${best.store}`
  if (best.sameProduct) return at
  if (best.compared === 'own_brand') return `${at}, its own brand ${best.brand ?? best.product}`
  if (best.compared === 'brand') return `${at}, another size`
  return `${at}: ${[best.brand, best.product].filter(Boolean).join(' ')}`
}

const total = computed(() => props.trip.totalAmount ?? (props.trip.itemsTotal || null))
const totalMismatch = computed(
  () =>
    props.trip.totalAmount !== null &&
    props.trip.purchases.length > 0 &&
    Math.abs(props.trip.totalAmount - props.trip.itemsTotal) > 0.01
)
const lightbox = ref<string | null>(null)

function toggleItem(id: number, checked: boolean) {
  router.patch(urlFor('list_items.update', { id }), { checked }, { preserveScroll: true })
}
function markReviewed() {
  router.patch(
    urlFor('trips.update', { id: props.trip.id }),
    { status: 'reviewed' },
    { preserveScroll: true }
  )
}
function reparse(id: number) {
  router.post(urlFor('receipts.reparse', { id }), {}, { preserveScroll: true })
}
function destroy() {
  if (confirm('Delete this trip, its receipts and items?')) {
    router.delete(urlFor('trips.destroy', { id: props.trip.id }))
  }
}

const editing = ref(false)
const form = useForm({
  storeId: props.trip.storeId,
  date: props.trip.date,
  totalAmount: props.trip.totalAmount,
  shoppingListId: props.trip.shoppingListId,
  notes: props.trip.notes,
})
function save() {
  form.patch(urlFor('trips.update', { id: props.trip.id }), {
    preserveScroll: true,
    onSuccess: () => (editing.value = false),
  })
}
</script>

<template>
  <Page :title="trip.storeName ?? trip.title ?? 'Shopping trip'" :back="urlFor('dashboard.index')">
    <template #actions><StatusBadge :status="trip.status" /></template>
    <template #subtitle
      >{{ formatDate(trip.date) }} · total {{ money(total, trip.currency) }}</template
    >

    <Section v-if="shoppingList" :title="`List: ${shoppingList.name}`" class="mt-0">
      <List>
        <ListRow v-for="item in shoppingList.items" :key="item.id" as="label">
          <Checkbox
            :model-value="item.checked"
            @update:model-value="toggleItem(item.id, !!$event)"
          />
          <span class="flex-1" :class="{ 'text-muted-foreground line-through': item.checked }">
            {{ item.text
            }}<span v-if="item.quantity" class="text-muted-foreground"> × {{ item.quantity }}</span>
          </span>
        </ListRow>
      </List>
    </Section>

    <Section title="Receipts">
      <div class="flex flex-wrap gap-3">
        <button
          v-for="r in trip.receipts"
          :key="r.id"
          type="button"
          class="relative h-28 w-20 overflow-hidden rounded-md border bg-muted"
          @click="lightbox = urlFor('receipts.show', { id: r.id })"
        >
          <img
            :src="urlFor('receipts.show', { id: r.id })"
            alt="Receipt"
            class="size-full object-cover"
          />
          <StatusBadge :status="r.status" class="absolute inset-x-1 bottom-1 justify-center" />
        </button>
        <ReceiptCapture
          v-slot="{ open, uploading }"
          :url="urlFor('trip_receipts.store', { id: trip.id })"
        >
          <Button variant="outline" class="h-28 w-20 flex-col" :disabled="uploading" @click="open">
            <Camera /> <span class="text-xs">{{ uploading ? '…' : 'Add' }}</span>
          </Button>
        </ReceiptCapture>
      </div>
      <Card v-if="trip.status === 'to_parse'" class="bg-muted text-sm">
        Waiting to be read. Ask your assistant: <em>“Process my pending Basket receipts.”</em>
      </Card>
      <div
        v-for="r in trip.receipts.filter((x) => x.parseNotes || x.status === 'error')"
        :key="`notes-${r.id}`"
        class="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <span class="flex-1">Receipt #{{ r.id }}: {{ r.parseNotes }}</span>
        <Button variant="ghost" size="sm" @click="reparse(r.id)"><RefreshCw /> Read again</Button>
      </div>
    </Section>

    <Section v-if="trip.purchases.length" :title="`Items (${trip.purchases.length})`">
      <List>
        <ListRow
          v-for="p in trip.purchases"
          :key="p.id"
          :as="p.productId ? Link : 'div'"
          :href="p.productId ? urlFor('products.show', { id: p.productId }) : undefined"
        >
          <div class="min-w-0 flex-1">
            <div class="truncate">
              {{ p.productName ?? p.rawText }}
              <span v-if="p.productBrand" class="text-muted-foreground">
                · {{ p.productBrand }}</span
              >
            </div>
            <div class="truncate text-sm text-muted-foreground">
              {{ p.rawText }}
              <span v-if="p.unit !== 'pcs' || p.quantity !== 1">
                · {{ p.quantity }} {{ p.unit }} × {{ money(p.unitPrice) }}
              </span>
              <span v-if="p.discount" class="text-price-down"> · −{{ money(p.discount) }}</span>
            </div>
            <div v-if="reportByPurchase.get(p.id)" class="flex flex-wrap gap-x-3 text-sm">
              <PriceDelta
                v-if="reportByPurchase.get(p.id)!.previousSameStore?.changePct"
                :pct="reportByPurchase.get(p.id)!.previousSameStore!.changePct"
              >
                vs last time
              </PriceDelta>
              <span
                v-if="(reportByPurchase.get(p.id)!.bestElsewhere?.diffPct ?? 0) > 0"
                class="text-price-up"
              >
                {{ cheaperElsewhere(reportByPurchase.get(p.id)!.bestElsewhere!) }}
              </span>
            </div>
            <div v-else-if="!p.productId" class="text-sm text-warning">
              Not matched to a product
            </div>
          </div>
          <div class="tabular">{{ money(p.lineTotal) }}</div>
        </ListRow>
      </List>
      <p v-if="report?.potentialSaving" class="text-sm text-muted-foreground">
        You could have saved about <strong>{{ money(report.potentialSaving) }}</strong> buying some
        items elsewhere.
      </p>
      <p v-if="totalMismatch" class="text-sm text-warning">
        Items add up to {{ money(trip.itemsTotal) }}, the receipt total is
        {{ money(trip.totalAmount) }}.
      </p>
      <Button
        v-if="trip.status === 'parsed'"
        variant="secondary"
        class="w-fit"
        @click="markReviewed"
      >
        <Check /> Looks right
      </Button>
    </Section>

    <Section title="Details">
      <div v-if="!editing" class="flex gap-2">
        <Button variant="outline" @click="editing = true">Edit details</Button>
        <Button variant="ghost" class="text-destructive" @click="destroy"
          ><Trash2 /> Delete trip</Button
        >
      </div>
      <Card v-else>
        <form class="grid gap-4" @submit.prevent="save">
          <Field label="Store" for="storeId" :error="form.errors.storeId">
            <Select
              id="storeId"
              v-model="form.storeId"
              placeholder="—"
              :options="stores.map((s) => ({ value: s.id, label: s.name }))"
            />
          </Field>
          <Field label="Date" for="date" :error="form.errors.date">
            <Input id="date" v-model="form.date" type="date" />
          </Field>
          <Field label="Total" for="totalAmount" :error="form.errors.totalAmount">
            <Input
              id="totalAmount"
              v-model.number="form.totalAmount"
              type="number"
              step="0.01"
              inputmode="decimal"
            />
          </Field>
          <Field label="Shopping list" for="shoppingListId">
            <Select
              id="shoppingListId"
              v-model="form.shoppingListId"
              placeholder="—"
              :options="lists.map((l) => ({ value: l.id, label: l.name }))"
            />
          </Field>
          <Field label="Notes" for="notes" hint="Your assistant sees these too">
            <Textarea id="notes" v-model="form.notes" rows="2" />
          </Field>
          <div class="flex gap-2">
            <Button type="submit" :disabled="form.processing">Save</Button>
            <Button type="button" variant="ghost" @click="editing = false">Cancel</Button>
          </div>
        </form>
      </Card>
    </Section>
  </Page>

  <div
    v-if="lightbox"
    class="fixed inset-0 z-50 grid place-items-center bg-foreground/80 p-4"
    @click="lightbox = null"
  >
    <img :src="lightbox" alt="Receipt" class="max-h-full max-w-full rounded-md" />
  </div>
</template>
