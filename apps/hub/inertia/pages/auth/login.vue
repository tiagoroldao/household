<script setup lang="ts">
/** Signing in: to the hub, or as the first step of signing in to an app or client */
import { Head } from '@inertiajs/vue3'
import { Form } from '@adonisjs/inertia/vue'
import PlainLayout from '~/layouts/plain.vue'
import Button from '@household/ui/components/button.vue'
import Card from '@household/ui/components/card.vue'
import Field from '@household/ui/components/field.vue'
import Input from '@household/ui/components/input.vue'

defineOptions({ layout: PlainLayout })

defineProps<{ interaction: { uid: string; clientName: string } | null; firstBoot: boolean }>()
</script>

<template>
  <Head title="Sign in" />
  <Card class="p-6">
    <h1 class="mb-1 text-lg font-semibold">Sign in</h1>
    <p v-if="interaction" class="mb-4 text-sm text-muted-foreground">
      to continue to {{ interaction.clientName }}
    </p>
    <p v-if="firstBoot" class="mb-4 text-sm text-muted-foreground">
      No one has an account yet. The link to make the first admin is in the hub's log.
    </p>
    <Form
      v-slot="{ processing, errors }"
      :route="interaction ? 'interaction.login' : 'session.store'"
      :params="interaction ? { uid: interaction.uid } : undefined"
      class="mt-4 grid gap-4"
    >
      <Field label="Email" for="email" :error="errors.email">
        <Input
          id="email"
          name="email"
          type="email"
          autocomplete="username"
          :aria-invalid="!!errors.email"
        />
      </Field>
      <Field label="Password" for="password" :error="errors.password">
        <Input
          id="password"
          name="password"
          type="password"
          autocomplete="current-password"
          :aria-invalid="!!errors.password"
        />
      </Field>
      <Button type="submit" :disabled="processing">{{
        processing ? 'Signing in…' : 'Sign in'
      }}</Button>
    </Form>
  </Card>
</template>
