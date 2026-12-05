<script setup lang="ts">
/**
 * MCP clients (claude.ai, Claude Code…). They can't register themselves:
 * an admin adds each one here, and pastes its ID and secret into the client.
 */
import { ref } from 'vue'
import { Form } from '@adonisjs/inertia/vue'
import { Pencil, Trash } from '@lucide/vue'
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
/** The client being edited, and its form */
const editing = ref<string | null>(null)
const edit = ref({ name: '', redirectUris: '' })
function toggleEdit(c: ClientView) {
  if (editing.value === c.id) {
    editing.value = null
    return
  }
  edit.value = { name: c.name, redirectUris: c.redirectUris.join('\n') }
  editing.value = c.id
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
      <ListRow v-for="c in clients" :key="c.id" class="flex-wrap items-start">
        <div class="flex min-w-0 flex-1 flex-col">
          <span>{{ c.name }}</span>
          <span class="truncate font-mono text-xs text-muted-foreground">{{ c.id }}</span>
          <span
            v-for="uri in c.redirectUris"
            :key="uri"
            class="truncate text-xs text-muted-foreground"
            >{{ uri }}</span
          >
          <span v-if="!c.redirectUris.length" class="text-xs text-warning"
            >No redirect address yet: its first sign-in asks an admin to allow one</span
          >
        </div>
        <Badge v-if="c.authMethod === 'none'" variant="outline">public</Badge>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          :aria-label="editing === c.id ? 'Stop editing' : 'Edit'"
          @click="toggleEdit(c)"
          ><Pencil
        /></Button>
        <Form route="clients.destroy" :params="{ id: c.id }">
          <Button
            type="submit"
            variant="ghost"
            size="icon"
            aria-label="Remove, and disconnect it everywhere"
            ><Trash
          /></Button>
        </Form>
        <Form
          v-if="editing === c.id"
          v-slot="{ errors, processing }"
          route="clients.update"
          :params="{ id: c.id }"
          class="grid w-full gap-3 pt-2"
          @success="editing = null"
        >
          <Field label="Name" :for="`name-${c.id}`" :error="errors.name">
            <Input :id="`name-${c.id}`" v-model="edit.name" name="name" />
          </Field>
          <Field
            label="Redirect URIs"
            :for="`uris-${c.id}`"
            :error="errors.redirectUris"
            hint="One per line. Empty: its next sign-in asks an admin to allow the one it uses"
          >
            <Textarea
              :id="`uris-${c.id}`"
              v-model="edit.redirectUris"
              name="redirectUris"
              class="font-mono text-sm"
            />
          </Field>
          <div class="flex gap-2">
            <Button type="submit" size="sm" :disabled="processing">Save</Button>
            <Button type="button" size="sm" variant="ghost" @click="editing = null">Cancel</Button>
          </div>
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
          hint="One per line: where the client receives the sign-in result. Unknown? Leave it empty: its first sign-in asks you to allow the one it uses"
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
