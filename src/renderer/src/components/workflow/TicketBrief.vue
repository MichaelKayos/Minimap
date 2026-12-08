<script setup lang="ts">
/**
 * Der Auftrag eines Tickets in der Übersicht: bei einer Aufgabe „Auftrag“ mit
 * der Beschreibung, bei einem Bug „Was passiert“, „Was passieren sollte“ und
 * die Schritte zum Nachstellen; dazu weitere `##`-Abschnitte vor den Kriterien.
 * Verlinkte Bilder (`![Screenshot 1](assets/…)`) stehen unter dem Text ihres
 * Abschnitts, nicht als Markdown im Text (workflow-board/42).
 */
import { computed } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import { bugSectionKey } from '../../../../shared/workflow/prompt'
import { useMessages } from '../../i18n'
import { markdownImages } from '../../workflow-images'
import { numberedSteps } from '../../workflow-notices'
import TicketBriefBlock from './TicketBriefBlock.vue'

const props = defineProps<{ ticket: Ticket }>()
const t = useMessages()

/** Ein Markdown-Bild, wie `markdownImages` es findet; im Text wird es entfernt. */
const IMAGE = /!\[[^\]]*\]\(\s*(?:<[^>]+>|[^\s)]+)(?:\s+"[^"]*")?\s*\)/g

/** Der Text ohne Bilder, leere Zeilen danach zusammengefasst; die Bilder daneben. */
function split(text: string): { text: string; images: { alt: string; src: string }[] } {
  const images = markdownImages(text)
  if (!images.length) return { text: text.trim(), images }
  const rest = text.replace(IMAGE, '').split('\n').map((line) => line.replace(/\s+$/, '')).join('\n')
  return { text: rest.replace(/\n{3,}/g, '\n\n').trim(), images }
}

/** Abschnitte mit Text oder Bild; Schritte als Liste, wenn sie nummeriert sind. */
const sections = computed(() => props.ticket.sections
  .filter(({ body }) => body.trim())
  .map(({ heading, body }) => {
    const key = bugSectionKey(heading)
    const { text, images } = split(body)
    return { heading, body: text, images, key, steps: key === 'steps' && text ? numberedSteps(text) : undefined }
  }))
const lead = computed(() => split(props.ticket.description))
/** Bei einem Bug steht „Was passiert“ schon als Abschnitt da; die Beschreibung wiederholte es nur. */
const showLead = computed(() => !!props.ticket.description.trim() && !sections.value.some(({ key }) => key === 'actual'))
const visible = computed(() => showLead.value || sections.value.length > 0)
/** Die erste Überschrift trägt die ID, auf die der Abschnitt zeigt. */
const headingId = (index: number): string | undefined => (!showLead.value && index === 0 ? 'ticket-brief' : undefined)
</script>

<template>
  <section v-if="visible" class="section brief" aria-labelledby="ticket-brief">
    <TicketBriefBlock v-if="showLead" :ticket-path="ticket.path" :heading="t.workflow.sections.brief" heading-id="ticket-brief" :text="lead.text" :images="lead.images" />
    <TicketBriefBlock
      v-for="(section, index) in sections"
      :key="`${index}:${section.heading}`"
      :ticket-path="ticket.path"
      :heading="section.heading"
      :heading-id="headingId(index)"
      :text="section.body"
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
