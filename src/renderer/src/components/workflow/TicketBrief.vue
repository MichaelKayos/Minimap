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
import { useMessages } from '../../i18n'
import { briefSections, showsLead, splitImages } from './ticket-brief'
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
