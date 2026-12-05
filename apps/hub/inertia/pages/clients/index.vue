<script setup lang="ts">
/**
 * MCP clients (claude.ai, Claude Code…). They can't register themselves:
 * an admin adds each one here, and pastes its ID and secret into the client.
 */
import { ref } from 'vue'
import { Form } from '@adonisjs/inertia/vue'
import { Trash } from '@lucide/vue'
import type { ClientView } from '@shared/views'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Badge from '@household/ui/components/badge.vue'
import Button from '@household/ui/components/button.vue'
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
  clients: ClientView[]
  known: Record<string, string>
  hubUrl: string
}>()

const name = ref('')
const redirectUris = ref('')
const authMethod = ref<ClientView['authMethod']>('client_secret_basic')
const methods = [
  { value: 'client_secret_basic', label: 'Client secret (HTTP Basic)' },
  { value: 'client_secret_post', label: 'Client secret (in the form)' },
  { value: 'none', label: 'No secret (public client, PKCE only)' },
]

function preset(label: string) {
  name.value = label
  redirectUris.value = props.known[label]
}
function reset() {
  name.value = ''
  redirectUris.value = ''
  authMethod.value = 'client_secret_basic'
}
</script>

<template>
  <Page title="Clients">
    <p class="mb-4 text-sm text-muted-foreground">
      LLM clients that connect to the household's MCP servers. Clients can't register themselves:
      add one here, then give it the client ID and secret.
    </p>

    <List>
      <EmptyState v-if="!clients.length">No clients yet.</EmptyState>
      <ListRow v-for="c in clients" :key="c.id">
        <div class="flex min-w-0 flex-1 flex-col">
          <span>{{ c.name }}</span>
          <span class="truncate font-mono text-xs text-muted-foreground">{{ c.id }}</span>
          <span
            v-for="uri in c.redirectUris"
            :key="uri"
            class="truncate text-xs text-muted-foreground"
            >{{ uri }}</span
          >
        </div>
        <Badge v-if="c.authMethod === 'none'" variant="outline">public</Badge>
        <Form route="clients.destroy" :params="{ id: c.id }">
          <Button
            type="submit"
            variant="ghost"
            size="icon"
            aria-label="Remove, and disconnect it everywhere"
            ><Trash
          /></Button>
        </Form>
      </ListRow>
    </List>

    <Section title="Add a client">
      <div class="mb-3 flex flex-wrap gap-2">
        <Button
          v-for="(_, label) in known"
          :key="label"
          type="button"
          variant="outline"
          size="sm"
          @click="preset(label)"
          >{{ label }}</Button
        >
      </div>
      <Form
        v-slot="{ errors, processing }"
        route="clients.store"
        class="grid gap-4"
        @success="reset"
      >
        <Field label="Name" for="name" :error="errors.name" hint="Shown to members at consent">
          <Input id="name" v-model="name" name="name" :aria-invalid="!!errors.name" />
        </Field>
        <Field
          label="Redirect URIs"
          for="redirectUris"
          :error="errors.redirectUris"
          hint="One per line: where the client receives the sign-in result"
        >
          <Textarea
            id="redirectUris"
            v-model="redirectUris"
            name="redirectUris"
            class="font-mono text-sm"
            :aria-invalid="!!errors.redirectUris"
          />
        </Field>
        <Field label="Authentication" for="authMethod">
          <Select id="authMethod" v-model="authMethod" name="authMethod" :options="methods" />
        </Field>
        <Button type="submit" class="w-fit" :disabled="processing">Add</Button>
      </Form>
    </Section>

    <Section title="Connecting a client">
      <div class="grid gap-3 text-sm">
        <p>
          The MCP URL of each app is on the hub's home page (the hub's own:
          <code class="font-mono">{{ hubUrl }}/mcp</code>).
        </p>
        <p>
          <strong>claude.ai</strong>: Settings → Connectors → Add custom connector. Paste the MCP
          URL, open Advanced settings and paste the client ID and secret.
        </p>
        <p><strong>Claude Code</strong>:</p>
        <pre class="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs">
claude mcp add --transport http --client-id &lt;ID&gt; --client-secret \
  --callback-port 33418 &lt;name&gt; &lt;MCP URL&gt;</pre>
        <p class="text-muted-foreground">
          Claude Code asks for the secret when you run it. Then sign in with
          <code class="font-mono">/mcp</code>.
        </p>
      </div>
    </Section>
  </Page>
</template>
