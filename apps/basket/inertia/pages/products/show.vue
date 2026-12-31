<script setup lang="ts">
/**
 * A product: its price at each store, over time, every purchase, what
 * each chain prints for it, and its details (search words, merging a
 * duplicate into it).
 */
import { ref } from 'vue'
import { router, useForm } from '@inertiajs/vue3'
import { Link } from '@adonisjs/inertia/vue'
import type { KindView, ProductPrices, ProductRow, ReceiptNameView } from '@shared/views'
import { SIZE_UNITS } from '@shared/statuses'
import { urlFor } from '~/client'
import { formatDate, money, perUnit } from '~/lib/format'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import PriceChart from '~/components/price_chart.vue'
import Badge from '@household/ui/components/badge.vue'
import Button from '@household/ui/components/button.vue'
import Card from '@household/ui/components/card.vue'
import EmptyState from '@household/ui/components/empty_state.vue'
import Field from '@household/ui/components/field.vue'
import Input from '@household/ui/components/input.vue'
import List from '@household/ui/components/list.vue'
import ListRow from '@household/ui/components/list_row.vue'
import Section from '@household/ui/components/section.vue'
import Select from '@household/ui/components/select.vue'
import Textarea from '@household/ui/components/textarea.vue'

defineOptions({ layout: AppLayout })

const props = defineProps<{
  prices: ProductPrices
  receiptNames: ReceiptNameView[]
  kinds: KindView[]
}>()

const p = props.prices.product
const subtitle = [p.brand, p.sizeValue ? `${p.sizeValue}${p.sizeUnit ?? ''}` : null, p.category]
  .filter(Boolean)
  .join(' · ')

// ---------- editing ----------
const editing = ref(false)
const form = useForm({
  name: p.name,
  brand: p.brand,
  category: p.category,
  sizeValue: p.sizeValue,
  sizeUnit: p.sizeUnit,
  kindId: p.kindId,
  aliasesText: p.aliases.join('\n'),
})
function save() {
  form
    .transform(({ aliasesText, ...data }) => ({
      ...data,
      aliases: aliasesText
        .split('\n')
        .map((a) => a.trim())
        .filter(Boolean),
    }))
    .patch(urlFor('products.update', { id: p.id }), { onSuccess: () => (editing.value = false) })
}

// ---------- merging a duplicate ----------
const mergeQuery = ref('')
const candidates = ref<ProductRow[]>([])
async function searchDuplicates() {
  const q = mergeQuery.value.trim()
  if (!q) return (candidates.value = [])
  const res = await fetch(urlFor('products.search', {}, { qs: { q } }), {
    headers: { Accept: 'application/json' },
  })
  candidates.value = res.ok ? ((await res.json()) as ProductRow[]).filter((c) => c.id !== p.id) : []
}
function merge(duplicate: ProductRow) {
  if (
    !confirm(
      `Merge “${duplicate.name}” into this product? Its history moves here and it is deleted.`
    )
  )
    return
  router.post(urlFor('products.merge', { id: p.id, fromId: duplicate.id }))
}
</script>

<template>
  <Page :title="p.name" :back="urlFor('products.index')" back-label="Products">
    <template v-if="subtitle" #subtitle>{{ subtitle }}</template>

    <Link
      v-if="p.kindId"
      :href="urlFor('kinds.show', { id: p.kindId })"
      class="text-sm text-muted-foreground underline-offset-4 hover:underline"
    >
      Compare all {{ p.kindName }} →
    </Link>
    <p v-else class="text-sm text-muted-foreground">
      No kind yet: give it one to compare it with other brands.
    </p>

    <Section title="By store">
      <List>
        <EmptyState v-if="!prices.stores.length">No purchases yet.</EmptyState>
        <ListRow v-for="s in prices.stores" :key="s.storeId ?? 'unknown'">
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              {{ s.storeName }}
              <Badge
                v-if="prices.cheapestStore?.storeId === s.storeId && prices.stores.length > 1"
                variant="success"
              >
                cheapest
              </Badge>
            </div>
            <div class="text-sm text-muted-foreground">
              last {{ formatDate(s.lastDate) }} · {{ s.observations }}× · {{ money(s.min) }}–{{
                perUnit(s.max, s.per)
              }}
            </div>
          </div>
          <div class="text-right tabular">
            <div>{{ money(s.lastPrice) }}</div>
            <div class="text-sm text-muted-foreground">
              {{ perUnit(s.lastNormalized, s.per) }}<span v-if="s.lastOnPromo"> · promo</span>
            </div>
          </div>
        </ListRow>
      </List>
    </Section>

    <Section
      v-if="prices.history.length > 1"
      :title="`Price over time (per ${prices.history[0].per})`"
    >
      <Card><PriceChart :history="prices.history" /></Card>
    </Section>

    <Section v-if="prices.history.length" title="History">
      <List>
        <ListRow
          v-for="o in [...prices.history].reverse()"
          :key="o.purchaseId"
          :as="Link"
          :href="urlFor('trips.show', { id: o.tripId })"
        >
          <div class="flex-1">
            <div>{{ formatDate(o.date) }}</div>
            <div class="text-sm text-muted-foreground">{{ o.storeName ?? '—' }}</div>
          </div>
          <div class="text-right tabular">
            <div>
              {{ money(o.lineTotal) }}
              <span v-if="o.discount" class="text-sm text-price-down"
                >−{{ money(o.discount) }}</span
              >
            </div>
            <div class="text-sm text-muted-foreground">{{ perUnit(o.normalizedPrice, o.per) }}</div>
          </div>
        </ListRow>
      </List>
    </Section>

    <Section v-if="receiptNames.length" title="On receipts">
      <List>
        <ListRow v-for="r in receiptNames" :key="r.id">
          <div class="min-w-0 flex-1">
            <div class="font-mono text-sm">{{ r.text }}</div>
            <div class="text-sm text-muted-foreground">
              {{ r.where }}<span v-if="r.note"> · {{ r.note }}</span>
            </div>
            <div v-if="r.alsoMeans.length" class="text-sm text-muted-foreground">
              Can also mean {{ r.alsoMeans.map((m) => m.productName).join(', ') }}
            </div>
          </div>
        </ListRow>
      </List>
    </Section>

    <Section title="Manage">
      <Button v-if="!editing" variant="outline" class="w-fit" @click="editing = true"
        >Edit product</Button
      >
      <Card v-else class="grid gap-6">
        <form class="grid gap-4" @submit.prevent="save">
          <Field label="Name" for="name" :error="form.errors.name">
            <Input id="name" v-model="form.name" />
          </Field>
          <div class="grid grid-cols-2 gap-3">
            <Field label="Brand" for="brand"><Input id="brand" v-model="form.brand" /></Field>
            <Field label="Category" for="category"
              ><Input id="category" v-model="form.category"
            /></Field>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <Field label="Size" for="sizeValue" :error="form.errors.sizeValue">
              <Input id="sizeValue" v-model.number="form.sizeValue" type="number" step="any" />
            </Field>
            <Field label="Unit" for="sizeUnit">
              <Select
                id="sizeUnit"
                v-model="form.sizeUnit"
                placeholder="—"
                :options="SIZE_UNITS.map((u) => ({ value: u, label: u }))"
              />
            </Field>
          </div>
          <Field
            label="Kind"
            for="kindId"
            hint="What it is, whatever the brand: prices compare by kind"
          >
            <Select
              id="kindId"
              v-model="form.kindId"
              placeholder="—"
              :options="kinds.map((k) => ({ value: k.id, label: `${k.name} (per ${k.basis})` }))"
            />
          </Field>
          <Field
            label="Search words"
            for="aliases"
            hint="One per line: other names to find this product by"
          >
            <Textarea id="aliases" v-model="form.aliasesText" rows="3" />
          </Field>
          <div class="flex gap-2">
            <Button type="submit" :disabled="form.processing">Save</Button>
            <Button type="button" variant="ghost" @click="editing = false">Cancel</Button>
          </div>
        </form>
        <div class="grid gap-2">
          <Field label="Merge a duplicate into this product" for="merge">
            <Input
              id="merge"
              v-model="mergeQuery"
              placeholder="Search duplicate…"
              @input="searchDuplicates"
            />
          </Field>
          <List v-if="candidates.length">
            <ListRow
              v-for="c in candidates"
              :key="c.id"
              as="button"
              type="button"
              class="w-full text-left"
              @click="merge(c)"
            >
              Merge “{{ c.name }}” ({{ c.purchaseCount }}×)
            </ListRow>
          </List>
        </div>
      </Card>
    </Section>
  </Page>
</template>
