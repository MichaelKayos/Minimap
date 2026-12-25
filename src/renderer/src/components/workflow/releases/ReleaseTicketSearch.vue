<script setup lang="ts">
/**
 * Das Suchfeld über die Tickets des Ordners in „Kriterium hinzufügen …“ und „Meldung zuordnen …“, bedient wie
 * „Verknüpfen mit“ (`LinkSearch.vue`).
 */
import { computed, useTemplateRef } from 'vue'
import { useCombobox } from '../../../composables/use-combobox'
import { useMessages } from '../../../composables/use-i18n'
import { fieldText } from '../../../search/folder-search-logic'
import { chosenLabel, ticketChoices } from '../../../workflow/release-tickets'
import type { ReleaseSource } from '../../../workflow/releases-view'
import AppIcon from '../../ui/AppIcon.vue'
import ScopeRow from './ScopeRow.vue'
import ScopeTicketState from './ScopeTicketState.vue'

const props = defineProps<{
  source: ReleaseSource
  /** Diese Tickets (`<bereich>/NN`) stehen nicht zur Wahl. */
  except?: readonly string[] | undefined
  required?: boolean
}>()
/** `<bereich>/NN`; `undefined` ohne Wahl. */
const ticket = defineModel<string | undefined>({ required: true })

/** Mehr zeigt die Liste nicht; jedes weitere Wort grenzt sie ein. */
const SHOWN = 50

const t = useMessages()
const words = computed(() => t.value.workflow.releases)
const field = useTemplateRef('field')

const { query, highlighted, listOpen, hits, close, pick, settle, fieldBinding } = useCombobox(
  (typed) => ticketChoices(typed, props.source, SHOWN, props.except),
  (hit) => (ticket.value = hit.id),
  field,
  useTemplateRef('options')
)
/** Nichts gefunden, oder es gibt womöglich mehr, als die Liste zeigt. */
const hint = computed(() => {
  if (!hits.value.length) return words.value.planning.noMatches
  return hits.value.length < SHOWN ? '' : t.value.files.folderSearch.firstHits(SHOWN)
})
const label = computed(() => chosenLabel(ticket.value, props.source))
const binding = fieldBinding(() =>
  listOpen.value
    ? {
        controls: 'release-ticket-hits',
        ...(hits.value.length && { activeDescendant: `release-ticket-hit-${highlighted.value}` })
      }
    : {}
)

function clear(): void {
  ticket.value = undefined
  close()
  field.value?.focus()
}

defineExpose({ settle })
</script>

<template>
  <div class="search">
    <input
      ref="field"
      v-bind="binding"
      :value="fieldText(query, label)"
      :required="required"
      :aria-label="words.common.kind.ticket"
    />
    <button
      v-if="ticket !== undefined && query === undefined"
      type="button"
      class="icon-button clear"
      :aria-label="words.common.remove(label)"
      @click="clear"
    >
      <AppIcon name="close" />
    </button>
    <!-- Ohne „prevent“ nähme der Klick dem Feld den Fokus, und die Liste ginge zu. -->
    <div v-if="listOpen" class="combobox-results" @mousedown.prevent>
      <ul id="release-ticket-hits" role="listbox" :aria-label="words.common.kind.ticket">
        <li
          v-for="(hit, index) in hits"
          :id="`release-ticket-hit-${index}`"
          :key="hit.id"
          ref="options"
          role="option"
          :aria-selected="index === highlighted"
          @click="pick(hit)"
        >
          <ScopeRow :reference="hit.reference" :title="hit.title"><ScopeTicketState :state="hit.state" /></ScopeRow>
        </li>
      </ul>
      <p v-if="hint" class="hint" role="status">{{ hint }}</p>
    </div>
  </div>
</template>

<style scoped>
.search {
  position: relative;
}

.search input {
  box-sizing: border-box;
  width: 100%;
}

/* Platz für den Knopf, der die Wahl entfernt. */
.search:has(.clear) input {
  padding-right: 34px;
}

.clear {
  position: absolute;
  top: 50%;
  right: 3px;
  transform: translateY(-50%);
}

/* Im Fluss statt darüber: Der Dialog ist niedrig und schnitte die Liste ab, so wächst er mit. */
.combobox-results {
  position: static;
}

[role='option'] {
  border-radius: var(--radius-s);
  cursor: pointer;
}

[role='option']:hover {
  background: var(--hover);
}

[role='option'][aria-selected='true'] {
  background: var(--selected);
}

.hint {
  margin: 0;
  padding: 6px 12px;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
