<script setup lang="ts">
/**
 * The household's chore categories: add, rename, delete. Deleting one
 * leaves its chores uncategorised, and says how many first.
 */
import { ref } from 'vue'
import { router, useForm } from '@inertiajs/vue3'
import { Link } from '@adonisjs/inertia/vue'
import { Pencil, Trash } from '@lucide/vue'
import type { CategoryView } from '@shared/views'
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

defineOptions({ layout: AppLayout })

defineProps<{ categories: CategoryView[] }>()

const chores = (n: number) => (n === 1 ? '1 chore' : `${n} chores`)

const editingId = ref<number | null>(null)
const edit = useForm({ name: '' })
function startEdit(c: CategoryView) {
  editingId.value = c.id
  edit.defaults({ name: c.name })
  edit.reset()
}
function save() {
  edit.put(urlFor('categories.update', { id: editingId.value! }), {
    preserveScroll: true,
    onSuccess: () => (editingId.value = null),
  })
}

const create = useForm({ name: '' })
function add() {
  create.post(urlFor('categories.store'), {
    preserveScroll: true,
    onSuccess: () => create.reset(),
  })
}

function destroy(c: CategoryView) {
  const left = c.choreCount
    ? ` Its ${chores(c.choreCount)} will be left uncategorised.`
    : ' No chore is in it.'
  if (confirm(`Delete the category “${c.name}”?${left}`)) {
    router.delete(urlFor('categories.destroy', { id: c.id }), { preserveScroll: true })
  }
}
</script>

<template>
  <Page title="Categories">
    <template #subtitle>One per chore, to find them by area of the house.</template>

    <List>
      <EmptyState v-if="!categories.length">No categories yet.</EmptyState>
      <template v-for="c in categories" :key="c.id">
        <ListRow v-if="editingId !== c.id">
          <Link
            :href="urlFor('chores.index', {}, { qs: { category: String(c.id) } })"
            class="grid flex-1 gap-0.5"
          >
            <span class="font-medium">{{ c.name }}</span>
            <span class="text-sm text-muted-foreground">{{ chores(c.choreCount) }}</span>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            :aria-label="`Rename ${c.name}`"
            @click="startEdit(c)"
          >
            <Pencil />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            class="text-destructive"
            :aria-label="`Delete ${c.name}`"
            @click="destroy(c)"
          >
            <Trash />
          </Button>
        </ListRow>
        <form v-else class="grid gap-3 p-4" @submit.prevent="save">
          <Field label="Name" for="edit-name" :error="edit.errors.name">
            <Input id="edit-name" v-model="edit.name" :aria-invalid="!!edit.errors.name" />
          </Field>
          <div class="flex gap-2">
            <Button type="submit" :disabled="edit.processing">Save</Button>
            <Button type="button" variant="ghost" @click="editingId = null">Cancel</Button>
          </div>
        </form>
      </template>
    </List>

    <Section title="Add a category">
      <Card>
        <form class="grid gap-3" @submit.prevent="add">
          <Field label="Name" for="name" :error="create.errors.name" hint="e.g. Kitchen, Garden">
            <Input id="name" v-model="create.name" :aria-invalid="!!create.errors.name" />
          </Field>
          <Button type="submit" class="w-fit" :disabled="create.processing">Add category</Button>
        </form>
      </Card>
    </Section>
  </Page>
</template>
