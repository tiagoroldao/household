<script setup lang="ts">
/**
 * "Needs attention": on the due day, or before it. Two native radios
 * styled as one segmented control, so the form posts `notice` as is.
 */
const props = defineProps<{ name: string }>()
const model = defineModel<'due' | 'before'>({ required: true })

const options = [
  { value: 'due', label: 'On the due day' },
  { value: 'before', label: 'Before' },
] as const
</script>

<template>
  <div role="radiogroup" class="inline-flex h-10 overflow-hidden rounded-md border border-input">
    <label
      v-for="o in options"
      :key="o.value"
      class="flex cursor-pointer items-center px-3 text-sm transition-colors not-first:border-l not-first:border-input hover:bg-muted has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring"
    >
      <input v-model="model" type="radio" class="sr-only" :name="props.name" :value="o.value" />
      {{ o.label }}
    </label>
  </div>
</template>
