<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import LinkExcerpt from './LinkExcerpt.vue'
import { useLinkPreview } from '../../composables/use-link-preview'
import { useMessages } from '../../composables/use-i18n'
import { api } from '../../app/api'
import type { LinkMode } from '../../preview/document-link'

type Links = Awaited<ReturnType<typeof api.search.markdownLinks>>
const props = defineProps<{
  path: string
  html: string
  article: HTMLElement | null
  resolveWiki: (address: string) => Promise<{ path: string; target?: { line: number; heading?: string } } | undefined>
  openWiki: (path: string, heading: string, mode: LinkMode) => Promise<void>
  openLink: (address: string, mode: LinkMode) => Promise<void>
  followWiki: (address: string, mode: LinkMode) => Promise<void>
}>()
const messages = useMessages()
const labels = computed(() => messages.value.documentLinks)
const { shown, label, style, tooltip } = useLinkPreview(props)
const links = shallowRef<Links>()
const expanded = ref(false)
const failed = ref(false)
const groups = computed(() =>
  links.value
    ? (['incoming', 'outgoing'] as const).map((key) => ({
        key,
        entries: links.value![key].map((link) => ({ link, title: key === 'incoming' ? link.source : link.target }))
      }))
    : []
)
watch([expanded, () => props.path], ([active, path], _, cleanup) => {
  if (!active) return
  links.value = undefined
  failed.value = false
  let cancelled = false
  cleanup(() => {
    cancelled = true
  })
  void api.search
    .markdownLinks(path)
    .then((result) => {
      if (!cancelled) links.value = result
    })
    .catch(() => {
      if (!cancelled) failed.value = true
    })
})
function follow(link: Links['incoming'][number], incoming: boolean) {
  if (incoming) return props.openWiki(link.source, 'L' + link.line, 'here')
  if (link.kind === 'wiki') return props.followWiki(link.target, 'here')
  if (/^https?:\/\//i.test(link.target)) return api.app.openExternal({ url: link.target })
  return props.openLink(link.target, 'here')
}
</script>
<template>
  <details class="document-references" @toggle="expanded = ($event.currentTarget as HTMLDetailsElement).open">
    <summary>{{ labels.title }}</summary>
    <p v-if="failed" role="alert">{{ labels.error }}</p>
    <p v-else-if="!links" role="status">{{ labels.loading }}</p>

    <p v-if="links?.truncated">{{ labels.incomplete }}</p>
    <section v-for="group in groups" :key="group.key">
      <strong>{{ labels[group.key] }} ({{ group.entries.length }})</strong>
      <button
        v-for="({ link, title }, index) in group.entries"
        :key="index"
        class="button quiet"
        type="button"
        @click="follow(link, group.key === 'incoming')"
      >
        <bdi>{{ title }}</bdi>
        <span>{{ link.context }}</span>
      </button>
    </section>
  </details>
  <Teleport v-if="shown" to="body">
    <LinkExcerpt :id="tooltip" :shown="shown" :label="label" :style="style" />
  </Teleport>
</template>
<style scoped>
.document-references {
  padding: 10px 18px;
  font: var(--text-m)/1.5 var(--sans);
  border-top: 1px solid var(--line);
  overflow-wrap: anywhere;
}
.document-references summary {
  cursor: pointer;
}
.document-references section {
  margin-top: 8px;
}
.document-references button {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  max-width: 100%;
  padding: 6px;
  text-align: left;
  white-space: normal;
}
.document-references bdi {
  color: var(--accent);
}
.document-references span {
  font-size: var(--text-s);
  color: var(--muted);
}
</style>
