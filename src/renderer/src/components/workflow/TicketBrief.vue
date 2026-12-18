<script setup lang="ts">
/**
 * Der Auftrag eines Tickets in der Übersicht: bei einer Aufgabe „Auftrag“ mit
 * der Beschreibung, bei einem Bug „Was passiert“, „Was passieren sollte“ und
 * die Schritte zum Nachstellen; dazu weitere `##`-Abschnitte vor den Kriterien.
 * Verlinkte Bilder (`![Screenshot 1](assets/…)`) stehen unter dem Text ihres
 * Abschnitts, nicht als Markdown im Text (workflow-board/42).
 * Der Text erscheint als Markdown, dargestellt im Arbeits-Thread der Vorschau;
 * bis er fertig ist (oder wenn es scheitert), als reiner Text.
 */
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import { currentLanguage, useMessages } from '../../composables/use-i18n'
import { createRenderer } from '../../preview/renderer'
import { briefSections, showsLead, splitImages } from '../../workflow/ticket-brief'
import TicketBriefBlock from './TicketBriefBlock.vue'

const props = defineProps<{ ticket: Ticket }>()
const t = useMessages()

const sections = computed(() => briefSections(props.ticket))
const lead = computed(() => splitImages(props.ticket.description))
/** Bei einem Bug steht „Was passiert“ schon als Abschnitt da; die Beschreibung wiederholte es nur. */
const showLead = computed(() => showsLead(props.ticket, sections.value))
const visible = computed(() => showLead.value || sections.value.length > 0)
/** Die erste Überschrift trägt die ID, auf die der Abschnitt zeigt. */
const headingId = (index: number): string | undefined => (!showLead.value && index === 0 ? 'ticket-brief' : undefined)

/* Markdown: alle Texte des Auftrags in einem Auftrag an den Arbeits-Thread, das HTML je Text. */
const texts = computed(() => [
  ...(showLead.value && lead.value.text ? [lead.value.text] : []),
  ...sections.value.flatMap((section) => (section.steps || !section.body ? [] : [section.body]))
])
const rendered = shallowRef(new Map<string, string>())
/** Erst im Fenster: Beim Rendern auf dem Server (Tests) gibt es keinen Arbeits-Thread, dort bleibt es Text. */
let renderer: ReturnType<typeof createRenderer> | undefined

function render(): void {
  if (renderer && texts.value.length)
    renderer.render({ kind: 'markdowns', profile: 'ticket', texts: texts.value, uiLanguage: currentLanguage() })
}

onMounted(() => {
  if (typeof Worker === 'undefined') return
  renderer = createRenderer((job, result) => {
    if (job.kind !== 'markdowns') return
    const next = new Map<string, string>()
    job.texts.forEach((text, at) => {
      const html = result.htmls?.[at]
      if (html !== undefined) next.set(text, html)
    })
    rendered.value = next
  })
  render()
})
watch([texts, currentLanguage], render)
onBeforeUnmount(() => renderer?.close())
const htmlOf = (text: string): string | undefined => rendered.value.get(text)
</script>

<template>
  <section v-if="visible" class="section brief" aria-labelledby="ticket-brief">
    <TicketBriefBlock
      v-if="showLead"
      :ticket-path="ticket.path"
      :worktree="ticket.worktree"
      :heading="t.workflow.sections.brief"
      heading-id="ticket-brief"
      :text="lead.text"
      :html="htmlOf(lead.text)"
      :images="lead.images"
    />
    <TicketBriefBlock
      v-for="(section, index) in sections"
      :key="`${index}:${section.heading}`"
      :ticket-path="ticket.path"
      :worktree="ticket.worktree"
      :heading="section.heading"
      :heading-id="headingId(index)"
      :text="section.body"
      :html="htmlOf(section.body)"
      :steps="section.steps"
      :images="section.images"
    />
  </section>
</template>

<style scoped>
.brief {
  gap: 16px;
}
</style>
