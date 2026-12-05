<script setup lang="ts">
/** First run: the first household member */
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
  <Head title="Welcome" />
  <Card class="p-6">
    <h1 class="text-lg font-semibold">Welcome to Basket</h1>
    <p class="mb-4 text-sm text-muted-foreground">
      Create the first household account. You can add other members later.
    </p>
    <Form v-slot="{ processing, errors }" route="setup.store" class="grid gap-4">
      <Field label="Name" for="fullName" :error="errors.fullName">
        <Input id="fullName" name="fullName" autocomplete="name" />
      </Field>
      <Field label="Email" for="email" :error="errors.email">
        <Input
          id="email"
          name="email"
          type="email"
          autocomplete="username"
          :aria-invalid="!!errors.email"
        />
      </Field>
      <Field label="Password" for="password" :error="errors.password" hint="At least 8 characters">
        <Input id="password" name="password" type="password" autocomplete="new-password" />
      </Field>
      <Field
        label="Repeat password"
        for="passwordConfirmation"
        :error="errors.passwordConfirmation"
      >
        <Input
          id="passwordConfirmation"
          name="passwordConfirmation"
          type="password"
          autocomplete="new-password"
        />
      </Field>
      <Button type="submit" :disabled="processing">Create account</Button>
    </Form>
  </Card>
</template>
