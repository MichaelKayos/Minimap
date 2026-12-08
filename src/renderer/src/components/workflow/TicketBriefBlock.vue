<script setup lang="ts">
/**
 * Ein Abschnitt im Auftrag eines Tickets (`TicketBrief`): Überschrift, Text
 * oder nummerierte Schritte, darunter die Bilder des Abschnitts.
 */
import TicketImageView from './TicketImageView.vue'

defineProps<{
  ticketPath: string
  heading: string
  headingId?: string | undefined
  text: string
  steps?: string[] | undefined
  images: { alt: string; src: string }[]
}>()
</script>

<template>
  <div class="block">
    <h3 :id="headingId">{{ heading }}</h3>
    <ol v-if="steps" class="steps">
      <li v-for="(step, at) in steps" :key="at">{{ step }}</li>
    </ol>
    <p v-else-if="text" class="text">{{ text }}</p>
    <div v-if="images.length" class="images">
      <TicketImageView v-for="(image, at) in images" :key="`${at}:${image.src}`" :ticket-path="ticketPath" :src="image.src" :alt="image.alt" :index="at + 1" />
    </div>
  </div>
</template>

<style scoped>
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
