<script setup lang="ts">
/**
 * A client's first sign-in, while it has no redirect URI: an admin allows
 * the address it asked for, and the sign-in carries on.
 */
import { Form } from '@adonisjs/inertia/vue'
import { ShieldQuestion } from '@lucide/vue'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Button from '@household/ui/components/button.vue'
import Card from '@household/ui/components/card.vue'

defineOptions({ layout: AppLayout })

defineProps<{
  client: { id: string; name: string } | null
  uri: string
  acceptable: boolean
  query: string
  canAllow: boolean
}>()
</script>

<template>
  <Page title="Allow a client">
    <Card v-if="!client" class="grid gap-2 p-6">
      <h2 class="font-semibold">Nothing to allow</h2>
      <p class="text-sm text-muted-foreground">
        This client doesn't exist, or it already has its redirect addresses. Start connecting again
        from the client.
      </p>
    </Card>

    <Card v-else class="grid gap-4 p-6">
      <div class="flex items-start gap-3">
        <ShieldQuestion class="mt-0.5 size-5 shrink-0 text-primary" />
        <div class="grid gap-1">
          <h2 class="font-semibold">{{ client.name }} is connecting for the first time</h2>
          <p class="text-sm text-muted-foreground">
            After you sign in and choose what it may do, the hub will send you back to this address.
            Allow it only if you just started connecting {{ client.name }}.
          </p>
        </div>
      </div>

      <code class="rounded bg-muted px-3 py-2 font-mono text-sm break-all">{{ uri }}</code>

      <p v-if="!acceptable" class="text-sm text-destructive">
        This isn't an address a client can come back to.
      </p>
      <p v-else-if="!canAllow" class="text-sm text-muted-foreground">
        Only an admin can allow it. Ask an admin to start connecting {{ client.name }} once.
      </p>
      <Form
        v-else
        v-slot="{ processing }"
        route="clients.redirect.allow"
        :params="{ id: client.id }"
        class="flex flex-wrap gap-2"
      >
        <input type="hidden" name="uri" :value="uri" />
        <input type="hidden" name="query" :value="query" />
        <Button type="submit" :disabled="processing">Allow and continue</Button>
        <Button as="a" href="/clients" variant="outline">Cancel</Button>
      </Form>
    </Card>
  </Page>
</template>
