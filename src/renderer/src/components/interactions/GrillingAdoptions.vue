<script setup lang="ts">
/**
 * Die Ziele der Übernahme einer beantworteten Fragerunde (agent-driven-interactions/16, 19, 38): das Dokument, das
 * der Inhalt nennt, und jedes verknüpfte Ticket (automatisch über die Session oder von Hand). Je Ziel eine eigene
 * Übernahme mit Vorschau; ein Ticket, das schon das Dokument ist, steht nur einmal da.
 */
import { computed } from 'vue'
import type { DocumentKind } from '../../../../shared/interactions/document-target'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { LinkTarget } from '../../../../shared/interactions/links'
import type { GrillingFrame } from '../../../../shared/interactions/quick/grilling-steps'
import { useLinkBoard } from '../../composables/use-link-board'
import { linksOfItem } from '../../interactions/board-links'
import { useInteractionLinksStore } from '../../stores/interaction-links'
import GrillingAdoption from './GrillingAdoption.vue'

const props = defineProps<{ item: FrameItem; frame: GrillingFrame }>()

const links = useInteractionLinksStore()
const board = useLinkBoard()

interface Target {
  kind: DocumentKind
  path: string
  /** Bei einer Konfiguration das Mitglied, das die Übernahme setzt (Ticket 38). */
  pointer?: string
  link?: LinkTarget
}

const targets = computed<Target[]>(() => {
  const document = props.frame.document
  const declared: Target[] = document
    ? [{ kind: document.kind ?? 'spec', path: document.path, ...(document.pointer && { pointer: document.pointer }) }]
    : []
  const linked = linksOfItem(props.item, links.manual[props.item.interactionId], board.value).flatMap(({ target }) =>
    target.kind === 'ticket' && !declared.some((one) => one.path === target.path)
      ? [{ kind: 'ticket' as const, path: target.path, link: target }]
      : []
  )
  return [...declared, ...linked]
})
</script>

<template>
  <GrillingAdoption
    v-for="target in targets"
    :key="`${target.link ? 'link' : 'document'}:${target.path}`"
    :item="item"
    :kind="target.kind"
    :path="target.path"
    :pointer="target.pointer"
    :link="target.link"
  />
</template>
