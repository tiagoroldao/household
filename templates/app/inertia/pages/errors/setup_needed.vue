<script setup lang="ts">
/** Instead of signing in, while the app isn't set up in the hub (@household/kit) */
import { Head } from '@inertiajs/vue3'
import type { SetupStatus } from '@household/kit'
import PlainLayout from '~/layouts/plain.vue'
import SetupNeeded from '@household/ui/components/setup_needed.vue'

defineOptions({ layout: PlainLayout })

defineProps<{ setup: SetupStatus }>()
</script>

<template>
  <Head title="Setup needed" />
  <SetupNeeded :setup="setup" app-name="Starter" />
</template>
