<script setup lang="ts">
/**
 * What can act for the member: clients they connected (OAuth), and
 * personal tokens for clients that can't do OAuth.
 */
import { computed, ref } from 'vue'
import { Form } from '@adonisjs/inertia/vue'
import { Plus, Trash } from '@lucide/vue'
import type { AppView, ConnectionView, PersonalTokenView } from '@shared/views'
import { formatDate } from '~/lib/format'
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

defineOptions({ layout: AppLayout })

const props = defineProps<{
  apps: AppView[]
  tokens: PersonalTokenView[]
  connections: ConnectionView[]
}>()

const targets = computed(() => [
  { id: 'hub', name: 'Household (apps, people, links)', canWrite: false, private: false },
  ...props.apps.map((a) => ({
    id: a.id,
    name: a.name,
    canWrite: true,
    private: a.sensitivity === 'private',
  })),
])
const levels = ref<Record<string, 'none' | 'read' | 'write'>>({})
const scopes = computed(() =>
  Object.entries(levels.value)
    .filter(([, level]) => level !== 'none')
    .map(([id, level]) => `${id}:${level}`)
)
</script>

<template>
  <Page title="Access">
    <template #subtitle>Clients and tokens that act for you, and in which apps.</template>

    <Section title="Connected clients">
      <List>
        <EmptyState v-if="!connections.length">
          None yet. Connect an LLM client to an app's MCP address and it will ask you here.
        </EmptyState>
        <ListRow v-for="c in connections" :key="c.grantId" class="items-start">
          <div class="grid flex-1 gap-1">
            <span class="font-medium">{{ c.clientName }}</span>
            <span class="flex flex-wrap gap-1">
              <Badge v-for="a in c.access" :key="a.app" variant="outline">
                {{ a.appName }}: {{ a.scopes.map((s) => s.split(':')[1]).join(', ') }}
              </Badge>
            </span>
          </div>
          <Form route="access.connections.destroy" :params="{ id: c.grantId }">
            <Button type="submit" variant="ghost" size="sm">Disconnect</Button>
          </Form>
        </ListRow>
      </List>
    </Section>

    <Section title="Personal tokens">
      <List>
        <EmptyState v-if="!tokens.length">No tokens.</EmptyState>
        <ListRow v-for="t in tokens" :key="t.id" class="items-start">
          <div class="grid flex-1 gap-1">
            <span class="font-medium"
              >{{ t.name }}
              <span class="font-mono text-xs text-muted-foreground">…{{ t.hint }}</span></span
            >
            <span class="flex flex-wrap gap-1">
              <Badge v-for="s in t.scopes" :key="s" variant="outline">{{ s }}</Badge>
            </span>
            <span class="text-xs text-muted-foreground">
              Made {{ formatDate(t.createdAt) }} ·
              {{ t.lastUsedAt ? `used ${formatDate(t.lastUsedAt)}` : 'never used' }}
            </span>
          </div>
          <Form route="access.tokens.destroy" :params="{ id: t.id }">
            <Button type="submit" variant="ghost" size="icon" aria-label="Revoke"><Trash /></Button>
          </Form>
        </ListRow>
      </List>

      <Form
        v-slot="{ errors, processing }"
        route="access.tokens.store"
        class="mt-2 grid gap-4"
        reset-on-success
      >
        <Field
          label="New token"
          for="name"
          :error="errors.name"
          hint="What will use it: 'Claude on my phone'"
        >
          <Input id="name" name="name" :aria-invalid="!!errors.name" />
        </Field>
        <fieldset class="grid gap-2">
          <legend class="mb-1 text-sm font-medium">What it may do</legend>
          <div v-for="t in targets" :key="t.id" class="flex flex-wrap items-center gap-3 text-sm">
            <span class="w-48"
              >{{ t.name }} <Badge v-if="t.private" variant="warning">private</Badge></span
            >
            <label
              v-for="level in t.canWrite ? ['none', 'read', 'write'] : ['none', 'read']"
              :key="level"
              class="flex items-center gap-1"
            >
              <input
                type="radio"
                :name="`level-${t.id}`"
                :value="level"
                :checked="(levels[t.id] ?? 'none') === level"
                class="accent-primary"
                @change="levels[t.id] = level as 'none' | 'read' | 'write'"
              />
              {{ level === 'none' ? 'No access' : level === 'read' ? 'Read' : 'Read and change' }}
            </label>
          </div>
          <input v-for="s in scopes" :key="s" type="hidden" name="scopes[]" :value="s" />
          <p v-if="errors.scopes" class="text-sm text-destructive">Choose at least one app</p>
        </fieldset>
        <Button type="submit" class="w-fit" :disabled="processing"><Plus /> Make token</Button>
      </Form>
    </Section>
  </Page>
</template>
