<script setup lang="ts">
/**
 * Die Seite „Entscheidungen“ im Hauptbereich (agent-driven-interactions/04): die
 * Custom-Fragen der Umgebung und der App-Rahmen der gewählten. Die Übersicht
 * mit Filtern und der Einstieg im Gespräch folgen mit Ticket 07 und N47; diese
 * Seite ist der kleinste Ort, an dem eine Frage beantwortet werden kann.
 */
import { computed, ref, watch } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { appShortcut as shortcut } from '../../app/shortcut'
import { useMessages } from '../../composables/use-i18n'
import { byUrgency } from '../../interactions/frame-words'
import { useInteractionsStore } from '../../stores/interactions'
import AppIcon from '../ui/AppIcon.vue'
import InteractionFrame from './InteractionFrame.vue'
import InteractionStatus from './InteractionStatus.vue'

/** `hidden`: Die Seite steht unter einem Vollbild; die native Ansicht des Gastes muss dann weg. */
const props = defineProps<{ hidden?: boolean }>()
defineEmits<{ back: [] }>()

const t = useMessages()
const store = useInteractionsStore()

/** Offene Fragen zuerst, dann Antworten mit ausstehender Zustellung (bedienung.md). */
const items = computed(() => [...store.items].sort(byUrgency))
const chosen = ref<string>()
const current = computed(() => items.value.find((item) => item.interactionId === chosen.value) ?? items.value[0])
// Die gezeigte Frage bleibt gezeigt, auch wenn sie nach dem Senden in der Reihenfolge nach hinten rückt.
watch(current, (item) => (chosen.value = item?.interactionId), { immediate: true })

/** Der Name einer Frage in der Liste: Titel, sonst Fragetext, sonst „Frage“. */
const titleOf = (item: FrameItem): string => t.value.interactions.questionName(item.title, item.question.text)
</script>

<template>
  <div class="page decisions">
    <header>
      <button
        type="button"
        class="button quiet back back-link"
        :title="shortcut.titled(t.sessionDialogs.lists.backToGrid, 'go-backToGrid')"
        @click="$emit('back')"
      >
        <AppIcon name="back" /> {{ t.sessionDialogs.lists.grid }}
      </button>
      <h1 class="page-title" tabindex="-1">{{ t.interactions.heading }}</h1>
    </header>
    <div class="body">
      <p v-if="!items.length" class="notice">{{ t.interactions.empty }}</p>
      <template v-else>
        <nav v-if="items.length > 1" class="questions" :aria-label="t.interactions.list">
          <button
            v-for="item in items"
            :key="item.interactionId"
            type="button"
            class="button quiet question"
            :aria-current="item.interactionId === current?.interactionId ? 'true' : undefined"
            @click="chosen = item.interactionId"
          >
            <span class="question-title">{{ titleOf(item) }}</span>
            <InteractionStatus :item="item" class="question-state" />
          </button>
        </nav>
        <InteractionFrame
          v-if="current"
          :key="current.interactionId"
          :item="current"
          :hidden="props.hidden"
          @later="$emit('back')"
        />
      </template>
    </div>
  </div>
</template>

<style scoped>
.decisions > .body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.questions {
  display: flex;
  gap: 8px;
  /* Eine Zeile auch bei vielen Fragen: Die Titel kürzen sich, der Rest scrollt seitlich. */
  overflow: auto hidden;
  /* Platz für den Fokusring, den das Scrollen sonst abschneidet. */
  margin: -2px;
  padding: 2px;
}

.question {
  display: inline-flex;
  flex: 0 1 auto;
  gap: 8px;
  min-width: 0;
}

.question[aria-current='true'] {
  background: var(--selected);
}

.question-title {
  min-width: 12ch;
  max-width: 32ch;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.question-state {
  flex: none;
  color: var(--status-color, var(--muted));
}
</style>
