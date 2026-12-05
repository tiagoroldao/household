<script setup lang="ts">
/**
 * "More": stores, spending over the last 90 days, connecting an AI
 * assistant, and the household (people and access live in the hub).
 */
import { computed, ref } from 'vue'
import { usePage } from '@inertiajs/vue3'
import { Link } from '@adonisjs/inertia/vue'
import { ChevronRight, Copy, ExternalLink, LogOut, Store } from '@lucide/vue'
import type { SpendingSummary } from '@shared/views'
import { urlFor } from '~/client'
import { money } from '~/lib/format'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Bar from '@household/ui/components/bar.vue'
import Button from '@household/ui/components/button.vue'
import Card from '@household/ui/components/card.vue'
import List from '@household/ui/components/list.vue'
import ListRow from '@household/ui/components/list_row.vue'
import Section from '@household/ui/components/section.vue'

defineOptions({ layout: AppLayout })

const props = defineProps<{ spending: SpendingSummary; mcpUrl: string }>()

const page = usePage()
const copied = ref(false)
async function copy(text: string) {
  await navigator.clipboard.writeText(text)
  copied.value = true
  setTimeout(() => (copied.value = false), 2000)
}

const maxSpent = computed(() => Math.max(1, ...props.spending.byStore.map((s) => s.spent)))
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
          Basket is an MCP server: your assistant reads receipts and manages lists through it. Add
          this address as a connector in Claude (Settings → Connectors → Add custom connector) or
          any MCP client; it will ask you to sign in to the household and choose what it may do.
        </p>
        <div class="flex items-center gap-2">
          <code class="min-w-0 flex-1 truncate rounded bg-muted px-2 py-1 font-mono text-xs">{{
            mcpUrl
          }}</code>
          <Button size="sm" variant="outline" @click="copy(mcpUrl)">
            <Copy /> {{ copied ? 'Copied' : 'Copy' }}
          </Button>
        </div>
        <p class="text-muted-foreground">
          For a client that can't sign in, make a personal token in the household (Access) and use
          <code class="font-mono">{{ mcpUrl }}/&lt;token&gt;</code>.
        </p>
      </Card>
    </Section>

    <Section title="Household">
      <List>
        <ListRow as="a" :href="page.props.hubUrl">
          <span class="flex-1">People, apps and access</span>
          <ExternalLink class="size-4 text-muted-foreground" />
        </ListRow>
      </List>
      <form method="post" action="/auth/logout">
        <input type="hidden" name="_csrf" :value="page.props.csrfToken" />
        <Button type="submit" variant="outline">
          <LogOut /> Sign out{{ page.props.member?.name ? ` ${page.props.member.name}` : '' }}
        </Button>
      </form>
    </Section>
  </Page>
</template>
