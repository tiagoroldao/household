<script setup lang="ts">
/**
 * Kinds: what the household shops for ("Basmati rice"), grouping the
 * products it would swap for one another, so prices compare across brands
 * and stores (docs/adr/0006-kinds.md).
 */
import { useForm } from '@inertiajs/vue3'
import { Link } from '@adonisjs/inertia/vue'
import { ChevronRight } from '@lucide/vue'
import type { KindView } from '@shared/views'
import { PRICE_BASES } from '@shared/unit_prices'
import { urlFor } from '~/client'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Button from '@household/ui/components/button.vue'
import Card from '@household/ui/components/card.vue'
import EmptyState from '@household/ui/components/empty_state.vue'
import Field from '@household/ui/components/field.vue'
import Input from '@household/ui/components/input.vue'
import List from '@household/ui/components/list.vue'
import ListRow from '@household/ui/components/list_row.vue'
import Section from '@household/ui/components/section.vue'
import Select from '@household/ui/components/select.vue'

defineOptions({ layout: AppLayout })

defineProps<{ kinds: KindView[] }>()

const create = useForm({ name: '', basis: 'kg' })
function add() {
  create.post(urlFor('kinds.store'))
}
</script>

<template>
  <Page title="Kinds" :back="urlFor('products.index')" back-label="Products">
    <template #subtitle>
      What you shop for, whatever the brand: prices compare across stores by kind.
    </template>
    <List>
      <EmptyState v-if="!kinds.length">
        No kinds yet: your assistant creates them with new products.
      </EmptyState>
      <ListRow v-for="k in kinds" :key="k.id" :as="Link" :href="urlFor('kinds.show', { id: k.id })">
        <div class="min-w-0 flex-1">
          <div class="truncate">{{ k.name }}</div>
          <div class="text-sm text-muted-foreground">
            per {{ k.basis }} · {{ k.productCount }} product{{ k.productCount === 1 ? '' : 's'
            }}<span v-if="k.brandMatters"> · brand matters</span>
          </div>
        </div>
        <ChevronRight class="size-4 text-muted-foreground" />
      </ListRow>
    </List>

    <Section title="New kind">
      <Card>
        <form class="grid gap-4" @submit.prevent="add">
          <Field label="Name" for="name" :error="create.errors.name">
            <Input id="name" v-model="create.name" placeholder="Basmati rice" />
          </Field>
          <Field label="Compare per" for="basis" :error="create.errors.basis">
            <Select
              id="basis"
              v-model="create.basis"
              :options="PRICE_BASES.map((b) => ({ value: b, label: b }))"
            />
          </Field>
          <Button type="submit" class="w-fit" :disabled="create.processing">Add kind</Button>
        </form>
      </Card>
    </Section>
  </Page>
</template>
