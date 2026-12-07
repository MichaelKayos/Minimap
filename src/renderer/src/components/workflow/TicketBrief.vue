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
import TicketImageView from './TicketImageView.vue'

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
</script>

<template>
  <section v-if="showLead || sections.length" class="section brief" aria-labelledby="ticket-brief">
    <div v-if="showLead" class="block">
      <h3 id="ticket-brief">{{ t.workflow.sections.brief }}</h3>
      <p v-if="lead.text" class="text">{{ lead.text }}</p>
      <div v-if="lead.images.length" class="images">
        <TicketImageView v-for="(image, at) in lead.images" :key="`${at}:${image.src}`" :ticket-path="ticket.path" :src="image.src" :alt="image.alt" :index="at + 1" />
      </div>
    </div>
    <div v-for="(section, index) in sections" :key="`${index}:${section.heading}`" class="block">
      <h3 :id="!showLead && index === 0 ? 'ticket-brief' : undefined">{{ section.heading }}</h3>
      <ol v-if="section.steps" class="steps">
        <li v-for="(step, at) in section.steps" :key="at">{{ step }}</li>
      </ol>
      <p v-else-if="section.body" class="text">{{ section.body }}</p>
      <div v-if="section.images.length" class="images">
        <TicketImageView v-for="(image, at) in section.images" :key="`${at}:${image.src}`" :ticket-path="ticket.path" :src="image.src" :alt="image.alt" :index="at + 1" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.brief {
  gap: 16px;
}

.block {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.text {
  margin: 0;
  line-height: 1.5;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.images {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  margin-top: 4px;
}

.steps {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding-left: 22px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.steps li::marker {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
</style>
