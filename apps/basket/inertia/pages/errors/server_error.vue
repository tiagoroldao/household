<script setup lang="ts">
import { Head } from '@inertiajs/vue3'
import { Link } from '@adonisjs/inertia/vue'
import PlainLayout from '~/layouts/plain.vue'
import Button from '@household/ui/components/button.vue'

defineOptions({ layout: PlainLayout })
</script>

<template>
  <Head title="Something went wrong" />
  <div class="grid gap-3">
    <h1 class="text-2xl font-semibold">Something went wrong</h1>
    <p class="text-muted-foreground">The server ran into an error. Try again in a moment.</p>
    <Button :as="Link" href="/" class="w-fit">Back home</Button>
  </div>
</template>
