<script setup lang="ts">
import { Head } from '@inertiajs/vue3'
import { Link } from '@adonisjs/inertia/vue'
import PlainLayout from '~/layouts/plain.vue'
import Button from '@household/ui/components/button.vue'

defineOptions({ layout: PlainLayout })
</script>

<template>
  <Head title="Not found" />
  <div class="grid gap-3">
    <h1 class="text-2xl font-semibold">Not found</h1>
    <p class="text-muted-foreground">This page doesn't exist, or it was deleted.</p>
    <Button :as="Link" href="/" class="w-fit">Back home</Button>
  </div>
</template>
