<script setup lang="ts">
/**
 * A native select (best on phones). Options come from `options`, plus an
 * empty choice when `placeholder` is given (its value is null).
 */
import { cn } from '~/lib/utils'
import { controlClass } from './variants'

type Value = string | number | boolean | null

const props = withDefaults(
  defineProps<{
    options: { value: Value; label: string }[]
    placeholder?: string
    class?: string
  }>(),
  { placeholder: undefined, class: '' }
)
const model = defineModel<Value>()
</script>

<template>
  <select v-model="model" :class="cn(controlClass, 'h-10', props.class)">
    <option v-if="placeholder !== undefined" :value="null">{{ placeholder }}</option>
    <option v-for="o in options" :key="String(o.value)" :value="o.value">{{ o.label }}</option>
  </select>
</template>
