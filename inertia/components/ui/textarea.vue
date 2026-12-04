<script setup lang="ts">
import { cn } from '~/lib/utils'
import { controlClass } from './variants'

const props = withDefaults(defineProps<{ class?: string }>(), { class: '' })
const model = defineModel<string | null>()
</script>

<template>
  <textarea v-model="model" :class="cn(controlClass, 'min-h-20', props.class)" />
</template>
