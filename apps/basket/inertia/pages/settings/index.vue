<script setup lang="ts">
/**
 * "More": stores, spending over the last 90 days, connecting an AI
 * assistant (MCP URL and access tokens), household members, signing out.
 */
import { computed, ref } from 'vue'
import { router, usePage } from '@inertiajs/vue3'
import { Form, Link } from '@adonisjs/inertia/vue'
import { ChevronRight, Copy, KeyRound, LogOut, Store, Trash2 } from '@lucide/vue'
import type { AccessTokenView, MemberView, SpendingSummary } from '@shared/views'
import { urlFor } from '~/client'
import { formatDateTime, money } from '~/lib/format'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Bar from '@household/ui/components/bar.vue'
import Button from '@household/ui/components/button.vue'
import Card from '@household/ui/components/card.vue'
import EmptyState from '@household/ui/components/empty_state.vue'
import Field from '@household/ui/components/field.vue'
import Input from '@household/ui/components/input.vue'
import List from '@household/ui/components/list.vue'
import ListRow from '@household/ui/components/list_row.vue'
import Section from '@household/ui/components/section.vue'

defineOptions({ layout: AppLayout })

const props = defineProps<{
  spending: SpendingSummary
  mcpUrl: string
  tokens: AccessTokenView[]
  members: MemberView[]
}>()

const page = usePage()
// Shown once, right after the token is created
const newToken = computed(() => page.flash?.newToken ?? null)
const connectorUrl = computed(() => (newToken.value ? `${props.mcpUrl}/${newToken.value}` : null))
const copied = ref(false)
async function copy(text: string) {
  await navigator.clipboard.writeText(text)
  copied.value = true
  setTimeout(() => (copied.value = false), 2000)
}

const maxSpent = computed(() => Math.max(1, ...props.spending.byStore.map((s) => s.spent)))

function revoke(token: AccessTokenView) {
  if (confirm(`Revoke “${token.name}”? Clients using it stop working.`)) {
    router.delete(urlFor('access_tokens.destroy', { id: token.id }), { preserveScroll: true })
  }
}
const addingMember = ref(false)
</script>

<template>
  <Page title="More">
    <List>
      <ListRow :as="Link" :href="urlFor('stores.index')">
        <Store class="size-5 text-muted-foreground" /><span class="flex-1">Stores</span>
        <ChevronRight class="size-4 text-muted-foreground" />
      </ListRow>
    </List>

    <Section v-if="spending.byStore.length" title="Last 90 days">
      <Card class="grid gap-4">
        <div v-for="s in spending.byStore" :key="s.store" class="grid gap-1">
          <div class="flex justify-between gap-2">
            <span
              >{{ s.store }}
              <span class="text-sm text-muted-foreground">{{ s.trips }} trips</span></span
            >
            <span class="tabular">{{ money(s.spent) }}</span>
          </div>
          <Bar :value="s.spent" :max="maxSpent" />
        </div>
      </Card>
      <List>
        <ListRow v-for="c in spending.byCategory" :key="c.category">
          <span class="flex-1">{{ c.category }}</span><span class="tabular">{{
            money(c.spent)
          }}</span>
        </ListRow>
      </List>
    </Section>

    <Section title="Connect an AI assistant">
      <Card class="grid gap-3 text-sm">
        <p>
          Basket is an MCP server: your assistant reads receipts and manages lists through it.
          Create a token, then add the connector URL in Claude (Settings → Connectors → Add custom
          connector) or any MCP client.
        </p>
        <div
          v-if="connectorUrl"
          class="grid gap-2 rounded-md bg-secondary p-3 text-secondary-foreground"
        >
          <strong>Your connector URL. Copy it now: it is shown only once.</strong>
          <code class="font-mono text-xs break-all">{{ connectorUrl }}</code>
          <Button size="sm" variant="outline" class="w-fit" @click="copy(connectorUrl)">
            <Copy /> {{ copied ? 'Copied' : 'Copy URL' }}
          </Button>
          <span class="text-xs">
            Clients that support headers can use <code class="font-mono">{{ mcpUrl }}</code> with
            <code class="font-mono">Authorization: Bearer {{ newToken }}</code
            >.
          </span>
        </div>
        <Form
          v-slot="{ errors, processing }"
          route="access_tokens.store"
          class="flex items-start gap-2"
          reset-on-success
          :options="{ preserveScroll: true }"
        >
          <Field label="New token" for="token-name" :error="errors.name" class="flex-1">
            <Input id="token-name" name="name" placeholder="e.g. Claude on my phone" />
          </Field>
          <Button type="submit" class="mt-6.5" :disabled="processing"><KeyRound /> Create</Button>
        </Form>
      </Card>
      <List>
        <EmptyState v-if="!tokens.length">No tokens yet.</EmptyState>
        <ListRow v-for="t in tokens" :key="t.id">
          <div class="flex-1">
            <div>{{ t.name }}</div>
            <div class="text-sm text-muted-foreground">
              created {{ formatDateTime(t.createdAt) }}
              <span v-if="t.lastUsedAt"> · last used {{ formatDateTime(t.lastUsedAt) }}</span>
            </div>
          </div>
          <Button variant="ghost" size="icon" aria-label="Revoke" @click="revoke(t)"
            ><Trash2
          /></Button>
        </ListRow>
      </List>
    </Section>

    <Section title="Household">
      <List>
        <ListRow v-for="m in members" :key="m.id">
          <div class="flex-1">
            <div>{{ m.fullName ?? m.email }}</div>
            <div v-if="m.fullName" class="text-sm text-muted-foreground">{{ m.email }}</div>
          </div>
        </ListRow>
      </List>
      <Button v-if="!addingMember" variant="outline" class="w-fit" @click="addingMember = true"
        >Add a member</Button
      >
      <Card v-else>
        <Form
          v-slot="{ errors, processing }"
          route="members.store"
          class="grid gap-3"
          :options="{ preserveScroll: true }"
          @success="addingMember = false"
        >
          <Field label="Name" for="m-name" :error="errors.fullName"
            ><Input id="m-name" name="fullName"
          /></Field>
          <Field label="Email" for="m-email" :error="errors.email">
            <Input id="m-email" name="email" type="email" autocomplete="off" />
          </Field>
          <Field
            label="Password"
            for="m-password"
            :error="errors.password"
            hint="At least 8 characters"
          >
            <Input id="m-password" name="password" type="password" autocomplete="new-password" />
          </Field>
          <Field label="Repeat password" for="m-password2" :error="errors.passwordConfirmation">
            <Input
              id="m-password2"
              name="passwordConfirmation"
              type="password"
              autocomplete="new-password"
            />
          </Field>
          <div class="flex gap-2">
            <Button type="submit" :disabled="processing">Add member</Button>
            <Button type="button" variant="ghost" @click="addingMember = false">Cancel</Button>
          </div>
        </Form>
      </Card>
    </Section>

    <Section title="Account">
      <Form route="session.destroy">
        <Button type="submit" variant="outline"><LogOut /> Sign out</Button>
      </Form>
    </Section>
  </Page>
</template>
