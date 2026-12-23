<script setup lang="ts">
/**
 * Ein Blatt im Compose-Baum (agent-driven-interactions/11): Auswahl, Ranking oder Slider; dazu Text und Plan (43),
 * Vergleich (36), Mehrfach- und Einzelwahl (45). Ein Wert geht nur als lokale Auswahl des Blatts an den Hauptprozess (`select` mit `leafId`); nichts sendet, nichts navigiert.
 */
import { computed } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { ComposeLeaf, ComposeValue } from '../../../../shared/interactions/quick/compose-tree'
import { useMessages } from '../../composables/use-i18n'
import { fieldLabelOf } from '../../interactions/field-labels'
import { useInteractionsStore } from '../../stores/interactions'
import ChoiceField from './ChoiceField.vue'
import CompareField from './CompareField.vue'
import ManyField from './ManyField.vue'
import NumberField from './NumberField.vue'
import PlanField from './PlanField.vue'
import RankingField from './RankingField.vue'
import SliderField from './SliderField.vue'
import TextField from './TextField.vue'

const props = defineProps<{ item: FrameItem; leaf: ComposeLeaf; disabled?: boolean }>()
const store = useInteractionsStore()

const pick = (value: ComposeValue) => void store.select(props.item, { leafId: props.leaf.id, value })
const valueOf = () => props.item.values?.[props.leaf.id]
/** Der Wert als Text, für Text, Zahl, Auswahl und Vergleich. */
const textOf = (): string | undefined => {
  const value = valueOf()
  return typeof value === 'string' ? value : undefined
}
const idsOf = (): string[] | undefined => {
  const value = valueOf()
  return Array.isArray(value) ? value : undefined
}
/** Ticket 45: Die Felder von sources, bug und handoff heißen nach dem Katalog. */
const t = useMessages()
const label = computed(() => fieldLabelOf(props.item, props.leaf, t.value.interactions))
</script>

<template>
  <TextField
    v-if="leaf.kind === 'text'"
    :data-field="leaf.id"
    :label="label"
    :value="textOf()"
    :optional="leaf.optional"
    :single-line="leaf.singleLine"
    :disabled="disabled"
    @pick="pick"
  />
  <NumberField
    v-else-if="leaf.kind === 'number'"
    :data-field="leaf.id"
    :label="label"
    :value="textOf()"
    :optional="leaf.optional"
    :disabled="disabled"
    @pick="pick"
  />
  <PlanField v-else-if="leaf.kind === 'plan'" :leaf="leaf" :values="item.values" :disabled="disabled" @pick="pick" />
  <ChoiceField
    v-else-if="leaf.kind === 'choice'"
    data-test="leaf-choice"
    :legend="label"
    :options="leaf.options"
    :value="textOf()"
    :recommended-id="leaf.recommendedId"
    :optional="leaf.optional"
    :disabled="disabled"
    @pick="pick"
  />
  <RankingField
    v-else-if="leaf.kind === 'ranking'"
    :leaf="leaf"
    :values="item.values"
    :disabled="disabled"
    @pick="pick"
  />
  <CompareField v-else-if="leaf.kind === 'compare'" :leaf="leaf" :value="textOf()" :disabled="disabled" @pick="pick" />
  <ManyField
    v-else-if="leaf.kind === 'many'"
    :leaf="leaf"
    :label="label"
    :value="idsOf()"
    :disabled="disabled"
    @pick="pick"
  />
  <ChoiceField
    v-else-if="leaf.kind === 'single'"
    data-test="leaf-single"
    :data-field="leaf.id"
    :legend="label"
    :options="leaf.options"
    :value="textOf()"
    :optional="leaf.optional"
    :disabled="disabled"
    @pick="pick"
  />
  <!-- Gewichte, Matrix und Sammelreview (Ticket 44) zeigen nur ihre Bausteine, ein freier Baum trägt sie nicht. -->
  <SliderField
    v-else-if="leaf.kind === 'slider'"
    :leaf="leaf"
    :value="typeof valueOf() === 'number' ? Number(valueOf()) : undefined"
    :disabled="disabled"
    @pick="pick"
  />
  <!-- Ticket 17: Eine neue Fassung änderte den Abschnitt dieses Werts; ein neuer Wert oder „Geprüft“ bestätigt ihn. -->
  <span
    v-if="item.state === 'pending' && item.recheck?.includes(leaf.id)"
    class="leaf-recheck"
    data-test="leaf-recheck"
    >{{ t.interactions.versions.recheckOne }}</span
  >
</template>

<style scoped>
.leaf-recheck {
  justify-self: start;
  font-size: var(--text-s);
  font-weight: 600;
}
</style>
