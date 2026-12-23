<script setup lang="ts">
/**
 * Die Designregeln einer Stilauswahl (agent-driven-interactions/48, gestaltung-c4.md „DESIGN.md als Textentwurf
 * prüfen und auf Wunsch speichern“): der Entwurf als Text zum gezeigten Stand, jederzeit und ohne Anfrage. Nach dem
 * Senden lässt er sich ins Projekt (`DESIGN.md`) oder als neuer Prototyp ins Studio übergeben, erst nach der Vorschau
 * des Hauptprozesses und „Übergeben“; „Abbrechen“ schreibt nichts. Den geschriebenen Text baut der Hauptprozess aus
 * der gesendeten Antwort, nicht aus diesem Entwurf.
 */
import { computed, ref } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { stylePayloadOf } from '../../../../shared/interactions/quick/style'
import { DESIGN_FILE, styleRuleLines } from '../../../../shared/interactions/quick/style-rules'
import { useMessages } from '../../composables/use-i18n'
import StyleRulesHandover from './StyleRulesHandover.vue'

const props = defineProps<{ item: FrameItem }>()

const t = useMessages()
const words = computed(() => t.value.interactions.styleChecks)
const open = ref(false)

/** Der gesendete Stand, sonst der Entwurf; ohne vollständigen Stand kein Text. */
const answered = computed(() => props.item.state === 'answered' && props.item.sent?.kind === 'answer')
const text = computed(() => {
  const frame = props.item.style
  const values = answered.value ? props.item.sent?.values : props.item.values
  const payload = frame && stylePayloadOf(frame, values)
  return payload && styleRuleLines(frame, payload, words.value.rules).join('\n')
})
</script>

<template>
  <section v-if="text" class="style-rules" :aria-label="words.rulesHeading" data-test="style-rules">
    <div class="head">
      <span class="label">{{ words.rulesHeading }}</span>
      <code dir="ltr">{{ DESIGN_FILE }}</code>
      <button
        type="button"
        class="button quiet push"
        :aria-expanded="open"
        data-test="style-rules-toggle"
        @click="open = !open"
      >
        {{ open ? words.hideRules : words.showRules }}
      </button>
    </div>
    <pre v-if="open" class="text" dir="auto" data-test="style-rules-text">{{ text }}</pre>
    <StyleRulesHandover v-if="answered" :item="item" />
  </section>
</template>

<style scoped>
.style-rules {
  display: grid;
  gap: 8px;
  min-width: 0;
  padding-top: 8px;
  border-top: 1px solid var(--line);
}
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-width: 0;
}
.label {
  font-weight: 600;
}
.push {
  margin-left: auto;
}
.text {
  margin: 0;
  padding: 8px;
  overflow-x: auto;
  border-radius: var(--radius-m);
  background: var(--surface);
  font-family: var(--mono);
  font-size: var(--text-s);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
