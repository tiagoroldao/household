<script setup lang="ts">
/**
 * One entry: the body as written, line breaks kept; hh:// links in it
 * open through the hub, which sends the member to the record's app.
 */
import { computed } from 'vue'
import { usePage } from '@inertiajs/vue3'
import { Form, Link } from '@adonisjs/inertia/vue'
import { Globe, Lock, Pencil, Trash } from '@lucide/vue'
import type { EntryView } from '@shared/views'
import { bodySegments } from '@shared/entries'
import { urlFor } from '~/client'
import { formatDateTime, formatDay } from '~/lib/format'
import { openLinkUrl } from '~/lib/links'
import AppLayout from '~/layouts/app.vue'
import Page from '~/components/page.vue'
import Badge from '@household/ui/components/badge.vue'
import Button from '@household/ui/components/button.vue'
import Card from '@household/ui/components/card.vue'
import Section from '@household/ui/components/section.vue'

defineOptions({ layout: AppLayout })

const props = defineProps<{ entry: EntryView; mine: boolean }>()

const page = usePage()
const segments = computed(() => bodySegments(props.entry.body))
const extraLinks = computed(() =>
  props.entry.links.filter((uri) => !props.entry.body.includes(uri))
)
const open = (uri: string) => openLinkUrl(page.props.hubUrl, uri)

const confirmDelete = () => window.confirm('Delete this entry for good?')
</script>

<template>
  <Page
    :title="entry.title ?? formatDay(entry.day, { weekday: true })"
    :back="urlFor('entries.index')"
    back-label="Entries"
  >
    <template #subtitle>
      <span v-if="entry.title">{{ formatDay(entry.day, { weekday: true }) }} · </span>
      {{ entry.names[entry.author] }}
    </template>
    <template v-if="mine" #actions>
      <Button
        :as="Link"
        :href="urlFor('entries.edit', { id: entry.id })"
        variant="ghost"
        size="icon"
        aria-label="Edit"
        ><Pencil
      /></Button>
      <Form route="entries.destroy" :params="{ id: entry.id }" :on-before="confirmDelete">
        <Button type="submit" variant="ghost" size="icon" aria-label="Delete"><Trash /></Button>
      </Form>
    </template>

    <div class="mb-4 flex flex-wrap items-center gap-1.5">
      <Badge v-if="entry.visibility === 'private'" variant="outline"><Lock /> Private</Badge>
      <Badge v-else variant="info"><Globe /> Household</Badge>
      <Badge v-for="id in entry.people" :key="id">{{ entry.names[id] }}</Badge>
      <Badge v-for="t in entry.tags" :key="t" variant="outline">#{{ t }}</Badge>
    </div>

    <Card>
      <p class="leading-relaxed break-words whitespace-pre-line">
        <template v-for="(s, i) in segments" :key="i">
          <a v-if="s.link" :href="open(s.text)" class="text-primary underline underline-offset-2">{{
            s.text
          }}</a>
          <template v-else>{{ s.text }}</template>
        </template>
      </p>
    </Card>

    <Section v-if="extraLinks.length" title="Links">
      <ul class="grid gap-1 text-sm">
        <li v-for="uri in extraLinks" :key="uri">
          <a :href="open(uri)" class="font-mono text-primary underline underline-offset-2">{{
            uri
          }}</a>
        </li>
      </ul>
    </Section>

    <p class="mt-6 text-xs text-muted-foreground">
      Written {{ formatDateTime(entry.createdAt) }}
      <span v-if="entry.updatedAt && entry.updatedAt !== entry.createdAt">
        · changed {{ formatDateTime(entry.updatedAt) }}</span
      >
      · <span class="font-mono">{{ entry.uri }}</span>
    </p>
  </Page>
</template>
