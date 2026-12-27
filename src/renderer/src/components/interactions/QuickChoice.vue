<script setup lang="ts">
/**
 * Der Baustein `choice` im App-Rahmen (agent-driven-interactions/11, Q89): eine Einzelentscheidung. Die Wahl ist
 * nur die lokale Auswahl im Hauptprozess (`select`); sie sendet nie und führt nirgends hin. Gesendet wird über die
 * Aktionen des Rahmens, wie bei einer Custom-Seite. Die Auswahl liegt nicht in der Komponente: Ein Wechsel von
 * Sprache, Theme oder Breite verliert sie nicht. Solange die eigene Antwort geschrieben wird, ersetzt sie die Wahl
 * (Vorschau „Keine Auswahl“ bei leerem Text): Die Optionen stehen dann leer und gesperrt; „Abbrechen“ bringt die
 * Wahl zurück, der geschriebene Text geht nicht durch einen Klick auf eine Option verloren.
 */
import { computed } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { useMessages } from '../../composables/use-i18n'
import { shownOptionOf } from '../../interactions/frame-words'
import { useInteractionsStore } from '../../stores/interactions'
import ChoiceField from './ChoiceField.vue'

/** `locked`: Eine Aktion läuft oder ein anderes Fenster zeigt die Frage. */
const props = defineProps<{ item: FrameItem; locked?: boolean }>()

const t = useMessages()
const store = useInteractionsStore()
const name = computed(() => t.value.interactions.questionName(props.item.title, props.item.question.text))
const writingOwn = computed(() => store.ownDrafts[props.item.interactionId] !== undefined)
</script>

<template>
  <ChoiceField
    data-test="block-choice"
    :legend="name"
    legend-hidden
    :options="item.question.options"
    :value="writingOwn ? undefined : shownOptionOf(item)"
    :recommended-id="item.recommendedId"
    :disabled="locked || writingOwn || item.state !== 'pending'"
    @pick="(optionId) => store.select(item, { optionId })"
  />
</template>
