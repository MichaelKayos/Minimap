<script setup lang="ts">
/**
 * Der Baustein `access` im App-Rahmen (agent-driven-interactions/57, Q89): Rechtevorschläge pro Rolle. Oben das
 * Statuswort, dass der Vorschlag nicht angewendet wird, darunter die Matrix (`AccessMatrix.vue`) und die Begründung mit
 * ihrem Zustand als Wort, sobald ein Zugriff vorgeschlagen ist. Alles ist nur lokale Auswahl je Blatt; gesendet wird
 * über die Aktionen des Rahmens, erst mit Begründung für jeden Zugriff. Keine echten Rechte, keine Konfiguration.
 */
import { computed } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { ACCESS_FIELDS } from '../../../../shared/interactions/quick/access'
import type { ComposeValue } from '../../../../shared/interactions/quick/compose-tree'
import { useMessages } from '../../composables/use-i18n'
import { accessLeafOf, reasonStateWord } from '../../interactions/access-matrix-view'
import { useInteractionsStore } from '../../stores/interactions'
import AccessMatrix from './AccessMatrix.vue'
import TextField from './TextField.vue'

/** `locked`: Eine Aktion läuft oder ein anderes Fenster zeigt die Frage. */
const props = defineProps<{ item: FrameItem; locked?: boolean }>()

const t = useMessages()
const words = computed(() => t.value.interactions.accessMatrix)
const store = useInteractionsStore()
const disabled = computed(() => props.locked || props.item.state !== 'pending')
const leaf = computed(() => accessLeafOf(props.item.compose ?? []))
const reason = computed(() => {
  const value = props.item.values?.[ACCESS_FIELDS.reason]
  return typeof value === 'string' ? value : undefined
})
const reasonState = computed(() =>
  leaf.value ? reasonStateWord(leaf.value, props.item.values, words.value) : undefined
)

const pick = (leafId: string, value: ComposeValue) => void store.select(props.item, { leafId, value })
</script>

<template>
  <div v-if="leaf" class="access-block" data-test="block-access">
    <p class="quiet" data-test="access-proposal">{{ words.proposal }}</p>
    <AccessMatrix :leaf="leaf" :values="item.values" :disabled="disabled" @pick="pick(leaf.id, $event)" />
    <div class="reason">
      <TextField
        :data-field="ACCESS_FIELDS.reason"
        :label="words.reason"
        :value="reason"
        optional
        :disabled="disabled"
        @pick="pick(ACCESS_FIELDS.reason, $event)"
      />
      <p v-if="reasonState" class="quiet" role="status" data-test="access-reason-state">{{ reasonState }}</p>
    </div>
  </div>
</template>

<style scoped>
.access-block,
.reason {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.reason {
  gap: 4px;
}

.quiet {
  margin: 0;
  color: var(--muted);
}
</style>
