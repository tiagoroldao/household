<script setup lang="ts">
import { Head } from '@inertiajs/vue3'
import { Form } from '@adonisjs/inertia/vue'
import AuthLayout from '~/layouts/auth.vue'
import Button from '@household/ui/components/button.vue'
import Card from '@household/ui/components/card.vue'
import Field from '@household/ui/components/field.vue'
import Input from '@household/ui/components/input.vue'

defineOptions({ layout: AuthLayout })
</script>

<template>
  <Head title="Sign in" />
  <Card class="p-6">
    <h1 class="mb-4 text-lg font-semibold">Sign in</h1>
    <Form v-slot="{ processing, errors }" route="session.store" class="grid gap-4">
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
