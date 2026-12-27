<script setup lang="ts">
/**
 * Die Leiste am Prototyp (design-systems/09, D11, D17, D23, D27, D30, wie im
 * Clickdummy): „Designsystem: <Name>“ oder „Kein Designsystem“ mit „Wählen …“,
 * dazu je Zustand ein Wort und seine Aktionen: „Designsystem geändert“ mit
 * „Ignorieren“ und „Übernehmen“ (ohne Session „Neue Session …“), „Ignoriert“
 * mit „Rückgängig“ bis zum Verlassen des Tabs, „Wartet“ mit „Zurückhalten“,
 * „Gesendet“, „Tokens warten“. „Übernehmen“ öffnet die Vorschau.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useStudioDesignSystemApplyStore } from '../../stores/studio-design-system-apply'
import { useStudioDesignSystemTabStore } from '../../stores/studio-design-system-tab'
import {
  barActions,
  barWords,
  type BarAction,
  type BarWord,
  type PrototypeBarState
} from '../../studio/design-system-apply'
import './studio-design-system-bar.css'

const tab = useStudioDesignSystemTabStore()
const apply = useStudioDesignSystemApplyStore()
const t = useMessages()
const words = computed(() => t.value.studio.designSystems)
const applyWords = computed(() => words.value.apply)
const prototype = computed(() => tab.prototype)
const linkedName = computed(() => {
  const linked = prototype.value?.system
  return linked ? (linked.name ?? linked.id) : applyWords.value.none
})
const problem = computed(() => (apply.problem ? applyWords.value.reasons[apply.problem] : undefined))

const wordText = computed((): Record<BarWord, string> => {
  const state = t.value.studio.handoff.state
  return {
    ignored: applyWords.value.ignored,
    waiting: state.waiting,
    sent: state.sent,
    changed: applyWords.value.changed,
    held: state.held,
    'no-session': t.value.studio.noSession,
    'tokens-waiting': words.value.tokensWaiting
  }
})
const actionText = computed((): Record<BarAction, string> => ({
  undo: applyWords.value.undo,
  hold: t.value.studio.handoff.hold,
  ignore: applyWords.value.ignore,
  apply: applyWords.value.apply,
  'new-session': t.value.studio.menu.newSession
}))

/** Die Wörter des Zustands; das erste ist hervorgehoben, solange etwas zu tun ist. */
const stateWords = computed(() =>
  (apply.bar ? barWords(apply.bar, !!apply.preview) : []).map((key, index) => ({
    key,
    text: wordText.value[key],
    strong: index === 0 && (key === 'changed' || key === 'waiting'),
    state: index === 0 ? key : undefined
  }))
)
const actions = computed(() =>
  (apply.bar ? barActions(apply.bar, !!apply.preview) : []).map((key) => ({
    key,
    text: actionText.value[key],
    // Höchstens ein Hauptknopf je Ansicht (DESIGN.md): den hat die Vorschau oder die Spalte der Rückmeldungen.
    kind: key === 'apply' ? '' : 'quiet'
  }))
)

type Handler = (id: string, bar: PrototypeBarState, system: string | undefined) => void
const handlers: Record<BarAction, Handler> = {
  undo: () => void apply.undo(),
  hold: (_id, bar) => {
    if (bar.kind === 'waiting') void apply.hold(bar.handoff)
  },
  ignore: (id) => void apply.ignore(id),
  apply: (id, _bar, system) => {
    if (system) apply.openPreview(system, [id])
  },
  'new-session': (id) => apply.newSession(id)
}

function run(action: BarAction): void {
  const open = prototype.value
  if (open && apply.bar) handlers[action](open.record.id, apply.bar, open.system?.id)
}
</script>

<template>
  <div v-if="prototype && apply.bar" class="ds-bar" data-prototype-design-system-bar>
    <span class="label">{{ applyWords.label }}</span>
    <strong class="name" :title="linkedName" data-linked-name>{{ linkedName }}</strong>
    <button type="button" class="button quiet" data-choose @click="apply.choosing = prototype.record.id">
      {{ applyWords.choose }}
    </button>
    <span
      v-for="word in stateWords"
      :key="word.key"
      class="word"
      :class="{ strong: word.strong }"
      :data-state="word.state"
    >
      {{ word.text }}
    </span>
    <span v-if="actions.length" class="actions">
      <button
        v-for="action in actions"
        :key="action.key"
        type="button"
        class="button"
        :class="action.kind"
        :disabled="apply.pending"
        :data-action="action.key"
        @click="run(action.key)"
      >
        {{ action.text }}
      </button>
    </span>
    <span v-if="problem" class="word problem" role="alert" data-problem>{{ problem }}</span>
  </div>
</template>
