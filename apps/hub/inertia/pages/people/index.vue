<script setup lang="ts">
import { computed, ref } from 'vue'
import { Form } from '@adonisjs/inertia/vue'
import { usePage } from '@inertiajs/vue3'
import { Trash } from '@lucide/vue'
import type { InviteView, PersonView } from '@shared/views'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Badge from '@household/ui/components/badge.vue'
import Button from '@household/ui/components/button.vue'
import Checkbox from '@household/ui/components/checkbox.vue'
import Field from '@household/ui/components/field.vue'
import Input from '@household/ui/components/input.vue'
import List from '@household/ui/components/list.vue'
import ListRow from '@household/ui/components/list_row.vue'
import Section from '@household/ui/components/section.vue'
import Select from '@household/ui/components/select.vue'

defineOptions({ layout: AppLayout })

const props = defineProps<{ people: PersonView[]; invites: InviteView[] }>()
const page = usePage()
const isChild = ref(false)

/** Who an invite is for: someone already here who doesn't sign in, or someone new */
const personId = ref<string | null>(null)
const inviteAdmin = ref(false)
const withoutAccount = computed(() =>
  props.people.filter((p) => !p.email).map((p) => ({ value: p.id, label: p.name }))
)
const day = (iso: string) => new Date(iso).toLocaleDateString()
</script>

<template>
  <Page title="People">
    <List>
      <ListRow v-for="p in people" :key="p.id">
        <span class="flex-1">{{ p.name }}</span>
        <Badge v-if="p.isChild" variant="info">child</Badge>
        <Badge v-if="p.isAdmin" variant="outline">admin</Badge>
        <span class="text-sm text-muted-foreground">{{ p.email ?? "doesn't sign in" }}</span>
      </ListRow>
    </List>

    <template v-if="page.props.member?.isAdmin">
      <Section v-if="invites.length" title="Invited">
        <List>
          <ListRow v-for="i in invites" :key="i.id">
            <span class="flex-1">{{ i.name }}</span>
            <Badge v-if="i.isAdmin" variant="outline">admin</Badge>
            <span class="text-sm text-muted-foreground">until {{ day(i.expiresAt) }}</span>
            <Form route="invites.destroy" :params="{ id: i.id }">
              <Button type="submit" variant="ghost" size="icon" aria-label="Revoke the invite"
                ><Trash
              /></Button>
            </Form>
          </ListRow>
        </List>
      </Section>

      <Section title="Invite someone to sign in">
        <p class="mb-3 text-sm text-muted-foreground">
          Nobody signs up: you make a link, valid for 7 days, and send it to them. They choose their
          own password.
        </p>
        <Form
          v-slot="{ errors, processing }"
          route="invites.store"
          class="grid gap-4"
          reset-on-success
          @success="((personId = null), (inviteAdmin = false))"
        >
          <Field v-if="withoutAccount.length" label="Who" for="personId">
            <Select
              id="personId"
              v-model="personId"
              :options="withoutAccount"
              placeholder="Someone new"
            />
          </Field>
          <input v-if="personId" type="hidden" name="personId" :value="personId" />
          <Field v-else label="Name" for="invite-name" :error="errors.name">
            <Input id="invite-name" name="name" :aria-invalid="!!errors.name" />
          </Field>
          <Field
            label="Email"
            for="invite-email"
            :error="errors.email"
            hint="Optional: fills in the form for them"
          >
            <Input id="invite-email" name="email" type="email" :aria-invalid="!!errors.email" />
          </Field>
          <label class="flex items-center gap-2 text-sm">
            <Checkbox v-model="inviteAdmin" /> An admin (adds people, apps and clients)
            <input type="hidden" name="isAdmin" :value="inviteAdmin ? '1' : '0'" />
          </label>
          <Button type="submit" class="w-fit" :disabled="processing">Make an invite link</Button>
        </Form>
      </Section>

      <Section title="Add someone who doesn't sign in">
        <Form
          v-slot="{ errors, processing }"
          route="people.store"
          class="grid gap-4"
          reset-on-success
          @success="isChild = false"
        >
          <Field label="Name" for="name" :error="errors.name">
            <Input id="name" name="name" :aria-invalid="!!errors.name" />
          </Field>
          <label class="flex items-center gap-2 text-sm">
            <Checkbox v-model="isChild" /> A child
            <input type="hidden" name="isChild" :value="isChild ? '1' : '0'" />
          </label>
          <Button type="submit" class="w-fit" :disabled="processing">Add</Button>
        </Form>
      </Section>
    </template>
  </Page>
</template>
