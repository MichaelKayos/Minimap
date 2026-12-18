<script setup lang="ts">
/**
 * Der Kopf des App-Rahmens (agent-driven-interactions/04, bedienung.md): Titel, Herkunft
 * mit Symbol und Namen der Session, das Statuswort und die Version in einer Zeile,
 * darunter der Fragetext, wenn der Titel ihn nicht schon nennt.
 */
import { computed, useTemplateRef } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { titleOf } from '../../sessions/status'
import AppIcon from '../ui/AppIcon.vue'
import InteractionStatus from './InteractionStatus.vue'

const props = defineProps<{ item: FrameItem; session: Session | undefined }>()

const t = useMessages()
const title = useTemplateRef<HTMLElement>('title')

const sessionName = computed(() => (props.session ? titleOf(props.session) : t.value.interactions.unknownSession))
const sessionIcon = computed(() => props.session && (props.session.kind === 'native' ? 'chat' : 'terminal'))
const heading = computed(() => t.value.interactions.questionName(props.item.title, props.item.question.text))
/** Der Fragetext unter dem Titel; ohne Titel steht er schon als Überschrift da. */
const subline = computed(() => (props.item.title ? props.item.question.text : undefined))

/** Setzt den Fokus auf die Überschrift, etwa wenn nach einer Aktion ihr Knopf verschwand. */
defineExpose({ focus: () => title.value?.focus() })
</script>

<template>
  <header class="frame-head">
    <div class="head-main">
      <h2 :id="`frame-${item.interactionId}`" ref="title" class="frame-title" tabindex="-1">{{ heading }}</h2>
      <p class="frame-meta">
        <span class="visually-hidden">{{ t.interactions.labelled(t.interactions.origin) }}</span>
        <span class="origin" data-test="origin"
          ><AppIcon v-if="sessionIcon" :name="sessionIcon" class="small" />{{ sessionName }}</span
        >
        <InteractionStatus :item="item" badge role="status" data-test="status-word" />
      </p>
    </div>
    <span class="frame-version">{{ t.interactions.version(item.version) }}</span>
  </header>
  <p v-if="subline" class="frame-question">{{ subline }}</p>
</template>

<style scoped>
.frame-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

/* Titel über Herkunft und Statuswort; schrumpft vor der Version. */
.head-main {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.frame-title {
  margin: 0;
  font-size: var(--text-l);
  overflow-wrap: anywhere;
}

.frame-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.origin {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.frame-version {
  flex: none;
  color: var(--muted);
}

.frame-question {
  margin: 0;
  color: var(--muted);
  overflow-wrap: anywhere;
}
</style>
