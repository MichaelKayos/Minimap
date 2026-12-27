<script setup lang="ts">
/**
 * Die Verknüpfungen einer Entscheidung mit Feature und Ticket im Kopf des Rahmens (agent-driven-interactions/19,
 * Q44): je Ziel sein Name und als Wort, wie es dazu kam (automatisch über die Session oder von Hand). Eine von Hand
 * lässt sich lösen, „Verknüpfen …“ wählt eine weitere. Nichts davon schreibt ins Projekt.
 */
import { computed, ref } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { LinkTarget } from '../../../../shared/interactions/links'
import { useMessages } from '../../composables/use-i18n'
import { useLinkBoard } from '../../composables/use-link-board'
import { linksOfItem, targetLabel } from '../../interactions/board-links'
import { useInteractionLinksStore } from '../../stores/interaction-links'
import AppIcon from '../ui/AppIcon.vue'
import InteractionLinkDialog from './InteractionLinkDialog.vue'

const props = defineProps<{ item: FrameItem; locked?: boolean }>()

const t = useMessages()
const store = useInteractionLinksStore()
const board = useLinkBoard()
const picking = ref(false)

const links = computed(() => linksOfItem(props.item, store.manual[props.item.interactionId], board.value))
const failed = computed(() => store.failed === props.item.interactionId)

function nameOf(target: LinkTarget): string {
  const label = targetLabel(target, board.value)
  return label.number === undefined
    ? label.title
    : t.value.interactions.links.ticket(label.feature, label.number, label.title)
}

const unlink = (target: LinkTarget) => void store.set(props.item.interactionId, target, false)
</script>

<template>
  <div class="links" role="group" :aria-label="t.interactions.links.heading" data-test="links">
    <span
      v-for="link in links"
      :key="link.target.kind === 'ticket' ? link.target.path : `feature:${link.target.feature}`"
      class="link"
      :data-source="link.source"
    >
      <span class="link-name truncate">{{ nameOf(link.target) }}</span>
      <span class="link-source">{{ t.interactions.links.source[link.source] }}</span>
      <button
        v-if="link.source === 'manual'"
        type="button"
        class="icon-button small"
        :aria-label="t.interactions.links.unlink(nameOf(link.target))"
        :disabled="locked || store.saving !== undefined"
        @click="unlink(link.target)"
      >
        <AppIcon name="close" />
      </button>
    </span>
    <button
      type="button"
      class="button quiet small"
      :disabled="locked || store.saving !== undefined"
      data-test="link-open"
      @click="picking = true"
    >
      {{ t.interactions.links.link }}
    </button>
    <span v-if="failed" class="link-failed" role="status">{{ t.interactions.links.failed }}</span>
    <InteractionLinkDialog v-if="picking" :item="item" :links="links" @close="picking = false" />
  </div>
</template>

<style scoped>
.links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-width: 0;
  font-size: var(--text-s);
  color: var(--muted);
}

/* Ohne Verknüpfung davor steht „Verknüpfen …“ bündig mit der Zeile darüber: der Innenabstand ragt nach links. */
.links > .button:first-child {
  margin-inline-start: -8px;
}

.link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 1px 4px 1px 8px;
  border: 1px solid var(--line);
  border-radius: var(--radius-round);
}

.link-name {
  max-width: 32ch;
  color: var(--text);
}

.link-failed {
  color: var(--text);
}
</style>
