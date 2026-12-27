<script setup lang="ts">
import { inject, watchEffect, watch, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { LinkResolution } from '../../preview/link-resolution'
import { linkOverview } from '../../composables/use-wiki-links'
import WikiIssue from './WikiIssue.vue'

const props = defineProps<{
  problems: [string, LinkResolution][]
  selected: string
  incomplete: boolean
  createFailed: boolean
  file: boolean
}>()
const emit = defineEmits<{ choose: [address: string, path: string, heading?: string]; create: [address: string] }>()
const t = useMessages()
const overview = useTemplateRef<HTMLDetailsElement>('overview')
const toolbar = inject(linkOverview, undefined)
function show() {
  if (!overview.value) return
  overview.value.open = true
  overview.value.querySelector('summary')?.focus()
}
watchEffect((cleanup) => {
  if (!toolbar || !props.file || !props.problems.length) return
  toolbar.value = { count: props.problems.length, show }
  cleanup(() => {
    toolbar.value = undefined
  })
})
watch(
  () => props.selected,
  (key) => {
    if (!key) return
    const row = overview.value?.querySelector<HTMLElement>('.selected')
    row?.focus()
  },
  { flush: 'post' }
)
</script>
<template>
  <details ref="overview" v-if="problems.length || (selected && incomplete)" class="wiki-issues" :open="!!selected">
    <summary>{{ t.files.markdown.issues }} ({{ problems.length }})</summary>
    <p v-if="incomplete">{{ t.files.markdown.incomplete }}</p>
    <p v-if="createFailed" role="alert">{{ t.files.markdown.createFailed }}</p>
    <WikiIssue
      v-for="[address, target] in problems"
      :key="address"
      :class="{ selected: selected === address }"
      :address="address"
      :target="target"
      :allow-create="!incomplete && file"
      @choose="(key, path, heading) => emit('choose', key, path, heading)"
      @create="emit('create', $event)"
    />
  </details>
</template>
<style scoped>
.wiki-issues {
  padding: 8px 12px;
  overflow-wrap: anywhere;
}
</style>
