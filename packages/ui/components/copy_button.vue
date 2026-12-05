<script setup lang="ts">
/** Copies `value` to the clipboard, and says so for a moment */
import { ref } from "vue";
import { Check, Copy } from "@lucide/vue";
import Button from "./button.vue";

const props = withDefaults(defineProps<{ value: string; label?: string }>(), {
  label: "Copy",
});
const copied = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;

async function copy() {
  await navigator.clipboard.writeText(props.value);
  copied.value = true;
  clearTimeout(timer);
  timer = setTimeout(() => (copied.value = false), 1500);
}
</script>

<template>
  <Button
    type="button"
    variant="ghost"
    size="icon"
    class="size-8 shrink-0"
    :aria-label="copied ? 'Copied' : label"
    :title="copied ? 'Copied' : label"
    @click.stop.prevent="copy"
  >
    <Check v-if="copied" class="text-primary" />
    <Copy v-else />
  </Button>
</template>
