<script setup lang="ts">
/**
 * The household's apps, for every member: open one, or copy its MCP address
 * to connect an LLM client (Access, and Clients for admins, say how).
 */
import { ExternalLink, Lock } from '@lucide/vue'
import type { AppView } from '@shared/views'
import { usePage } from '@inertiajs/vue3'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Badge from '@household/ui/components/badge.vue'
import CopyButton from '@household/ui/components/copy_button.vue'
import EmptyState from '@household/ui/components/empty_state.vue'
import List from '@household/ui/components/list.vue'
import ListRow from '@household/ui/components/list_row.vue'
import Section from '@household/ui/components/section.vue'

defineOptions({ layout: AppLayout })

defineProps<{ apps: AppView[]; hubMcpUrl: string }>()
const page = usePage()
</script>

<template>
  <Page title="Apps">
    <List>
      <EmptyState v-if="!apps.length">
        No apps yet.
        <template v-if="page.props.member?.isAdmin">Add one under Apps.</template>
      </EmptyState>
      <ListRow v-for="a in apps" :key="a.id" class="items-start">
        <div class="grid min-w-0 flex-1 gap-1">
          <a
            :href="a.url"
            target="_blank"
            rel="noopener"
            class="group flex items-center gap-2 font-medium"
          >
            <span class="group-hover:underline">{{ a.name }}</span>
            <ExternalLink class="size-3.5 text-muted-foreground" aria-label="opens in a new tab" />
            <Badge v-if="a.sensitivity === 'private'" variant="warning"
              ><Lock class="size-3" /> private</Badge
            >
          </a>
          <span class="text-sm text-muted-foreground">{{ a.description }}</span>
          <div class="flex items-center gap-1">
            <span class="shrink-0 text-xs text-muted-foreground">MCP</span>
            <code class="min-w-0 truncate font-mono text-xs text-muted-foreground">{{
              a.mcpUrl
            }}</code>
            <CopyButton :value="a.mcpUrl" :label="`Copy ${a.name}'s MCP address`" />
          </div>
        </div>
      </ListRow>
    </List>

    <Section title="Connecting an LLM">
      <div class="grid gap-2 text-sm text-muted-foreground">
        <p>
          Give an LLM client an app's MCP address. You sign in and choose what it may do in that
          app; review it later in Access.
        </p>
        <p v-if="page.props.member?.isAdmin">
          The client must be added under Clients first, for its ID and secret.
        </p>
        <p v-else>The client must be added by an admin first.</p>
        <div class="flex items-center gap-1">
          <span class="shrink-0 text-xs">The hub's own (apps, people, links)</span>
          <code class="min-w-0 truncate font-mono text-xs">{{ hubMcpUrl }}</code>
          <CopyButton :value="hubMcpUrl" label="Copy the hub's MCP address" />
        </div>
      </div>
    </Section>
  </Page>
</template>
