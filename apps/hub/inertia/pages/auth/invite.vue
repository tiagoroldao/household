<script setup lang="ts">
/** Making one's account from an invite link */
import { Head } from '@inertiajs/vue3'
import { Form } from '@adonisjs/inertia/vue'
import PlainLayout from '~/layouts/plain.vue'
import Button from '@household/ui/components/button.vue'
import Card from '@household/ui/components/card.vue'
import Field from '@household/ui/components/field.vue'
import Input from '@household/ui/components/input.vue'

defineOptions({ layout: PlainLayout })

defineProps<{ invite: { token: string; name: string; email: string; isAdmin: boolean } | null }>()
</script>

<template>
  <Head title="Join" />
  <Card v-if="!invite" class="grid gap-2 p-6">
    <h1 class="text-lg font-semibold">This invite can't be used</h1>
    <p class="text-sm text-muted-foreground">
      It has expired or was already used. Ask for a new one.
    </p>
  </Card>
  <Card v-else class="p-6">
    <h1 class="mb-1 text-lg font-semibold">Join the household</h1>
    <p class="mb-4 text-sm text-muted-foreground">
      {{
        invite.isAdmin ? 'You will be an admin.' : 'Make your account: one sign-in for every app.'
      }}
    </p>
    <Form
      v-slot="{ processing, errors }"
      route="invites.accept"
      :params="{ token: invite.token }"
      class="grid gap-4"
    >
      <Field label="Your name" for="name" :error="errors.name">
        <Input
          id="name"
          name="name"
          autocomplete="name"
          :value="invite.name"
          :aria-invalid="!!errors.name"
        />
      </Field>
      <Field label="Email" for="email" :error="errors.email">
        <Input
          id="email"
          name="email"
          type="email"
          autocomplete="username"
          :value="invite.email"
          :aria-invalid="!!errors.email"
        />
      </Field>
      <Field label="Password" for="password" :error="errors.password" hint="At least 8 characters">
        <Input id="password" name="password" type="password" autocomplete="new-password" />
      </Field>
      <Field label="Password again" for="passwordConfirmation" :error="errors.passwordConfirmation">
        <Input
          id="passwordConfirmation"
          name="passwordConfirmation"
          type="password"
          autocomplete="new-password"
        />
      </Field>
      <Button type="submit" :disabled="processing">Join</Button>
    </Form>
  </Card>
</template>
