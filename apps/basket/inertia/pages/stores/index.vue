<script setup lang="ts">
/**
 * Stores, usually created by the assistant when it reads a receipt.
 * Aliases are the names printed on receipts; chain notes, kept by the
 * assistant, say how the chain's receipts print things.
 */
import { ref } from 'vue'
import { useForm } from '@inertiajs/vue3'
import { Pencil } from '@lucide/vue'
import type { StoreView } from '@shared/views'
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
import Textarea from '@household/ui/components/textarea.vue'

defineOptions({ layout: AppLayout })

defineProps<{ stores: StoreView[] }>()

const toAliases = (text: string) =>
  text
    .split('\n')
    .map((a) => a.trim())
    .filter(Boolean)

const editingId = ref<number | null>(null)
const edit = useForm({
  name: '',
  chain: '' as string | null,
  location: '' as string | null,
  aliasesText: '',
})
function startEdit(s: StoreView) {
  editingId.value = s.id
  edit.defaults({
    name: s.name,
    chain: s.chain,
    location: s.location,
    aliasesText: s.aliases.join('\n'),
  })
  edit.reset()
}
function save() {
  edit
    .transform(({ aliasesText, ...data }) => ({ ...data, aliases: toAliases(aliasesText) }))
    .patch(urlFor('stores.update', { id: editingId.value! }), {
      preserveScroll: true,
      onSuccess: () => (editingId.value = null),
    })
}

const create = useForm({ name: '', chain: '', location: '' })
function add() {
  create.post(urlFor('stores.store'), { preserveScroll: true, onSuccess: () => create.reset() })
}
</script>

<template>
  <Page title="Stores" :back="urlFor('settings.index')" back-label="More">
    <template #subtitle
      >Usually created by your assistant from a receipt. Aliases are the names receipts
      print.</template
    >
    <List>
      <EmptyState v-if="!stores.length">No stores yet.</EmptyState>
      <template v-for="s in stores" :key="s.id">
        <ListRow v-if="editingId !== s.id">
          <div class="flex-1">
            <div>{{ s.name }}</div>
            <div class="text-sm text-muted-foreground">
              {{ [s.chain, s.location].filter(Boolean).join(' · ') }}
            </div>
            <div v-if="s.chainOwnBrands.length" class="text-sm text-muted-foreground">
              Own brand: {{ s.chainOwnBrands.join(', ') }}
            </div>
            <p v-if="s.chainNotes" class="mt-1 text-sm whitespace-pre-line text-muted-foreground">
              {{ s.chainNotes }}
            </p>
          </div>
          <Button variant="ghost" size="icon" aria-label="Edit" @click="startEdit(s)"
            ><Pencil
          /></Button>
        </ListRow>
        <form v-else class="grid gap-3 p-4" @submit.prevent="save">
          <Field label="Name" for="edit-name" :error="edit.errors.name">
            <Input id="edit-name" v-model="edit.name" />
          </Field>
          <div class="grid grid-cols-2 gap-3">
            <Field label="Chain" for="edit-chain"
              ><Input id="edit-chain" v-model="edit.chain"
            /></Field>
            <Field label="Location" for="edit-location"
              ><Input id="edit-location" v-model="edit.location"
            /></Field>
          </div>
          <Field label="Aliases" for="edit-aliases" hint="One per line">
            <Textarea id="edit-aliases" v-model="edit.aliasesText" rows="2" />
          </Field>
          <div class="flex gap-2">
            <Button type="submit" :disabled="edit.processing">Save</Button>
            <Button type="button" variant="ghost" @click="editingId = null">Cancel</Button>
          </div>
        </form>
      </template>
    </List>

    <Section title="Add a store">
      <Card>
        <form class="grid gap-3" @submit.prevent="add">
          <Field
            label="Name"
            for="name"
            :error="create.errors.name"
            hint="With the branch: “Esselunga Viale Piave”"
          >
            <Input id="name" v-model="create.name" />
          </Field>
          <div class="grid grid-cols-2 gap-3">
            <Field label="Chain" for="chain"><Input id="chain" v-model="create.chain" /></Field>
            <Field label="Location" for="location"
              ><Input id="location" v-model="create.location"
            /></Field>
          </div>
          <Button type="submit" class="w-fit" :disabled="create.processing">Add store</Button>
        </form>
      </Card>
    </Section>
  </Page>
</template>
