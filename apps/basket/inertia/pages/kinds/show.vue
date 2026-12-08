<script setup lang="ts">
/**
 * A kind: at each store, the product usually bought there, the cheapest
 * recently and the cheapest of the chain's own brand, per kg / l / piece;
 * its products, its details, and merging a duplicate into it (or undoing
 * a merge).
 */
import { ref } from 'vue'
import { router, useForm } from '@inertiajs/vue3'
import { Link } from '@adonisjs/inertia/vue'
import type { KindMergeView, KindPrices, KindView } from '@shared/views'
import { PRICE_BASES } from '@shared/unit_prices'
import { urlFor } from '~/client'
import { formatDate, perUnit } from '~/lib/format'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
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

const props = defineProps<{ prices: KindPrices; merges: KindMergeView[]; others: KindView[] }>()

const k = props.prices.kind
const months = Math.round(props.prices.windowDays / 30.5)

const editing = ref(false)
const form = useForm({ name: k.name, basis: k.basis, brandMatters: k.brandMatters, notes: k.notes })
const brandRule =
  k.brandMatters === null
    ? 'brand: not decided'
    : k.brandMatters
      ? 'the brand matters'
      : 'any brand'
const brandOptions = [
  { value: true, label: 'Yes: the brand is part of what it is' },
  { value: false, label: 'No: any brand will do' },
]
function save() {
  form.patch(urlFor('kinds.update', { id: k.id }), { onSuccess: () => (editing.value = false) })
}

// ---------- merging a duplicate, and undoing it ----------
const duplicateId = ref<number | null>(null)
const duplicateOptions = props.others.map((o) => ({
  value: o.id,
  label: `${o.name} (${o.productCount} ${o.productCount === 1 ? 'product' : 'products'})`,
}))
function merge() {
  const duplicate = props.others.find((o) => o.id === duplicateId.value)
  if (!duplicate) return
  if (
    !confirm(
      `Merge “${duplicate.name}” into this kind? Its products move here and it is deleted. You can undo it below.`
    )
  )
    return
  router.post(urlFor('kinds.merge', { id: k.id, fromId: duplicate.id }))
}
function unmerge(m: KindMergeView) {
  if (!confirm(`Make “${m.name}” a kind again, with the products it had?`)) return
  router.post(urlFor('kinds.unmerge', { mergeId: m.id }))
}
</script>

<template>
  <Page :title="k.name" :back="urlFor('kinds.index')" back-label="Kinds">
    <template #subtitle
      >Compared per {{ k.basis }} · {{ brandRule
      }}<span v-if="k.notes"> · {{ k.notes }}</span></template
    >

    <Section title="By store" class="mt-0">
      <List>
        <EmptyState v-if="!prices.stores.length">No comparable purchases yet.</EmptyState>
        <ListRow v-for="s in prices.stores" :key="s.storeId">
          <div class="grid min-w-0 flex-1 gap-1">
            <div class="flex items-center gap-2">
              {{ s.storeName }}
              <Badge
                v-if="prices.cheapestStore?.storeId === s.storeId && prices.stores.length > 1"
                variant="success"
                >cheapest</Badge
              >
            </div>
            <div class="flex justify-between gap-3 text-sm">
              <span class="truncate text-muted-foreground"
                >Usual: {{ s.usual.product }}, {{ formatDate(s.usual.date) }}</span
              >
              <span class="tabular">{{ perUnit(s.usual.normalizedPrice, k.basis) }}</span>
            </div>
            <div class="flex justify-between gap-3 text-sm">
              <span class="truncate text-muted-foreground">
                <template v-if="s.cheapest"
                  >Cheapest: {{ s.cheapest.product
                  }}<span v-if="s.cheapest.onPromo"> (promo)</span></template
                >
                <template v-else>Nothing in the last {{ months }} months</template>
              </span>
              <span v-if="s.cheapest" class="tabular">{{
                perUnit(s.cheapest.normalizedPrice, k.basis)
              }}</span>
            </div>
            <div v-if="s.ownBrand" class="flex justify-between gap-3 text-sm">
              <span class="truncate text-muted-foreground"
                >Own brand: {{ s.ownBrand.brand }} {{ s.ownBrand.product
                }}<span v-if="s.ownBrand.onPromo"> (promo)</span></span
              >
              <span class="tabular">{{ perUnit(s.ownBrand.normalizedPrice, k.basis) }}</span>
            </div>
          </div>
        </ListRow>
      </List>
    </Section>

    <Section title="Products">
      <List>
        <EmptyState v-if="!prices.products.length">No products of this kind yet.</EmptyState>
        <ListRow
          v-for="p in prices.products"
          :key="p.id"
          :as="Link"
          :href="urlFor('products.show', { id: p.id })"
        >
          <div class="min-w-0 flex-1">
            {{ p.name }}<span v-if="p.brand" class="text-muted-foreground"> · {{ p.brand }}</span>
            <div v-if="!p.comparable" class="text-sm text-muted-foreground">
              Not compared: needs a size or weight per {{ k.basis }}
            </div>
          </div>
          <Badge v-if="!p.comparable" variant="warning">no size</Badge>
        </ListRow>
      </List>
    </Section>

    <Section title="Manage">
      <Button v-if="!editing" variant="outline" class="w-fit" @click="editing = true"
        >Edit kind</Button
      >
      <Card v-else>
        <form class="grid gap-4" @submit.prevent="save">
          <Field label="Name" for="name" :error="form.errors.name">
            <Input id="name" v-model="form.name" />
          </Field>
          <Field label="Compare per" for="basis" :error="form.errors.basis">
            <Select
              id="basis"
              v-model="form.basis"
              :options="PRICE_BASES.map((b) => ({ value: b, label: b }))"
            />
          </Field>
          <Field
            label="Does the brand matter?"
            for="brandMatters"
            hint="Decides whether your assistant asks which brand a receipt line is"
          >
            <Select
              id="brandMatters"
              v-model="form.brandMatters"
              placeholder="Not decided"
              :options="brandOptions"
            />
          </Field>
          <Field label="Notes" for="notes"
            ><Textarea id="notes" v-model="form.notes" rows="2"
          /></Field>
          <div class="flex gap-2">
            <Button type="submit" :disabled="form.processing">Save</Button>
            <Button type="button" variant="ghost" @click="editing = false">Cancel</Button>
          </div>
        </form>
      </Card>
      <div v-if="duplicateOptions.length" class="flex items-end gap-2">
        <Field
          label="Merge a duplicate into this kind"
          for="duplicate"
          :hint="`Kinds compared per ${k.basis}`"
          class="flex-1"
        >
          <Select
            id="duplicate"
            v-model="duplicateId"
            placeholder="Choose a kind"
            :options="duplicateOptions"
          />
        </Field>
        <Button variant="outline" :disabled="duplicateId === null" @click="merge">Merge</Button>
      </div>
    </Section>

    <Section v-if="merges.length" title="Merged into this kind">
      <List>
        <ListRow v-for="m in merges" :key="m.id">
          <div class="min-w-0 flex-1">
            {{ m.name }}
            <div class="text-sm text-muted-foreground">
              {{ formatDate(m.mergedAt.slice(0, 10)) }} · {{ m.productCount }}
              {{ m.productCount === 1 ? 'product' : 'products' }}
            </div>
          </div>
          <Button variant="ghost" @click="unmerge(m)">Unmerge</Button>
        </ListRow>
      </List>
    </Section>
  </Page>
</template>
