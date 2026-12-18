<script setup lang="ts">
/**
 * Ein Abschnitt im Auftrag eines Tickets (`TicketBrief`): Überschrift, Text
 * oder nummerierte Schritte, darunter die Bilder des Abschnitts.
 */
import MarkdownView from '../preview/MarkdownView.vue'
import TicketImageView from './TicketImageView.vue'

defineProps<{
  ticketPath: string
  /** Der Worktree der geltenden Fassung (worktree-management/12): Wechselt er, laden die Bilder neu. */
  worktree?: string | undefined
  heading: string
  headingId?: string | undefined
  text: string
  /** Der Text als Markdown dargestellt; solange es fehlt, der reine Text. */
  html?: string | undefined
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
    <MarkdownView
      v-else-if="text && html !== undefined"
      class="rich"
      :html="html"
      :context="{ profile: 'ticket', path: worktree ? undefined : ticketPath }"
    />
    <p v-else-if="text" class="text">{{ text }}</p>
    <div v-if="images.length" class="images">
      <TicketImageView
        v-for="(image, at) in images"
        :key="`${at}:${image.src}`"
        :ticket-path="ticketPath"
        :worktree="worktree"
        :src="image.src"
        :alt="image.alt"
        :index="at + 1"
      />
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

/* Markdown im schmalen Panel: dicht, ohne die Abstände einer ganzen Seite. */
.rich {
  min-width: 0;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.rich :deep(> :first-child) {
  margin-top: 0;
}

.rich :deep(> :last-child) {
  margin-bottom: 0;
}

.rich :deep(p),
.rich :deep(ul),
.rich :deep(ol),
.rich :deep(blockquote),
.rich :deep(pre) {
  margin: 0 0 8px;
}

.rich :deep(ul),
.rich :deep(ol) {
  padding-left: 20px;
}

.rich :deep(li + li) {
  margin-top: 2px;
}

.rich :deep(li::marker) {
  color: var(--muted);
}

.rich :deep(h1),
.rich :deep(h2),
.rich :deep(h3),
.rich :deep(h4) {
  margin: 12px 0 4px;
  padding: 0;
  font-size: var(--text-base);
  font-weight: 600;
  border: 0;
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
