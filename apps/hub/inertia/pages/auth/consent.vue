<script setup lang="ts">
/**
 * A client (an LLM app, a script) asks to act for the member in some of
 * the household's apps. The member chooses, per app, none, read, or read
 * and write. Private apps start at none.
 */
import { reactive } from 'vue'
import { Head } from '@inertiajs/vue3'
import { Form } from '@adonisjs/inertia/vue'
import { Lock } from '@lucide/vue'
import type { ConsentResourceView } from '@shared/views'
import PlainLayout from '~/layouts/plain.vue'
import Badge from '@household/ui/components/badge.vue'
import Button from '@household/ui/components/button.vue'
import Card from '@household/ui/components/card.vue'

defineOptions({ layout: PlainLayout })

const props = defineProps<{
  uid: string
  clientName: string
  clientUri: string | null
  resources: ConsentResourceView[]
  staysConnected: boolean
}>()

const access = reactive(Object.fromEntries(props.resources.map((r) => [r.resource, r.suggested])))

function choices(r: ConsentResourceView) {
  return [
    { value: 'none', label: 'No access' },
    { value: 'read', label: 'Read' },
    ...(r.canWrite ? [{ value: 'write', label: 'Read and change' }] : []),
  ]
}
</script>

<template>
  <Head title="Allow access" />
  <Card class="grid gap-5 p-6">
    <div>
      <h1 class="text-lg font-semibold">{{ clientName }} wants to act for you</h1>
      <p v-if="clientUri" class="text-sm text-muted-foreground">{{ clientUri }}</p>
    </div>

    <Form route="interaction.consent" :params="{ uid }" class="grid gap-5">
      <fieldset v-for="r in resources" :key="r.resource" class="grid gap-2">
        <legend class="mb-1 flex items-center gap-2 font-medium">
          {{ r.appName }}
          <Badge v-if="r.sensitivity === 'private'" variant="warning"
            ><Lock class="size-3" /> private</Badge
          >
        </legend>
        <p class="text-sm text-muted-foreground">{{ r.description }}</p>
        <div class="flex flex-wrap gap-3">
          <label v-for="c in choices(r)" :key="c.value" class="flex items-center gap-1.5 text-sm">
            <input
              v-model="access[r.resource]"
              type="radio"
              :name="`access[${r.resource}]`"
              :value="c.value"
              class="accent-primary"
            />
            {{ c.label }}
          </label>
        </div>
      </fieldset>
      <p v-if="!resources.length" class="text-sm text-muted-foreground">
        It only asks who you are.
      </p>
      <p v-if="staysConnected" class="text-sm text-muted-foreground">
        It stays connected until you disconnect it (Access).
      </p>
      <Button type="submit">Allow</Button>
    </Form>
    <Form route="interaction.abort" :params="{ uid }">
      <Button type="submit" variant="ghost" class="w-full">Cancel</Button>
    </Form>
  </Card>
</template>
