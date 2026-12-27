<script setup lang="ts">
/**
 * Erreichbarkeit des gewählten Elements in beiden Richtungen (agent-driven-interactions/52): was es über Beziehungen
 * des Modells erreicht und wovon es erreicht wird, mit der Zahl der Schritte. Grundlage ist allein das Modell, die
 * Überschrift sagt es; ein Laufzeitnachweis ist das nicht. Ohne gewähltes Element steht nichts da.
 */
import { computed } from 'vue'
import type { C4Model } from '../../../../shared/interactions/c4/model'
import { c4Reach } from '../../../../shared/interactions/c4/reach'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{ model: C4Model; elementId?: string | undefined }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.architectureReview)
const labels = computed(() => new Map(props.model.elements.map((element) => [element.id, element.label])))
const reach = computed(() => c4Reach(props.model, props.elementId ?? ''))
/** Je Richtung die erreichten Elemente mit ihren Schritten als eine Zeile; leer heißt keine. */
const line = (items: readonly { id: string; distance: number }[]) =>
  items.map((item) => `${labels.value.get(item.id) ?? item.id} (${t.value.steps(item.distance)})`).join(', ')
const rows = computed(() => [
  { key: 'downstream', word: t.value.downstream, text: line(reach.value.downstream) },
  { key: 'upstream', word: t.value.upstream, text: line(reach.value.upstream) }
])
</script>

<template>
  <section v-if="elementId !== undefined" class="c4-reach" :aria-label="t.reach" data-test="c4-reach">
    <h4>{{ t.reach }}</h4>
    <dl>
      <template v-for="row in rows" :key="row.key">
        <dt>{{ row.word }}</dt>
        <dd :data-test="`c4-reach-${row.key}`" :class="{ muted: !row.text }">{{ row.text || t.none }}</dd>
      </template>
    </dl>
  </section>
</template>

<style scoped>
.c4-reach {
  display: grid;
  gap: 4px;
  min-width: 0;
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}
.c4-reach h4,
.c4-reach dd {
  margin: 0;
}
.c4-reach h4 {
  font-size: var(--text-s);
}
dl {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 2px 12px;
  margin: 0;
}
</style>
