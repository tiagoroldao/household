<script setup lang="ts">
import { cn } from '~/lib/utils'
import { controlClass } from './variants'

const props = withDefaults(defineProps<{ class?: string }>(), { class: '' })
const model = defineModel<string | number | null>()
</script>

<template>
  <input v-model="model" :class="cn(controlClass, 'h-10', props.class)" />
</template>
