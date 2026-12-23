<script setup lang="ts">
/**
 * Der Editor des C4-Modells (agent-driven-interactions/51): Formulare für Element, Beziehung und Sicht, Ableiten,
 * JSON und neues Modell. Alles wirkt auf den Vorschlag (`use-c4-proposal.ts`), eine geprüfte Kopie gegen die
 * gebundene Fassung; der Baustein zeigt währenddessen die Kandidatenfassung. Der Stand steht immer als Wort da:
 * Entwurf, Veraltet oder Unverändert, ein abgewiesener Schritt mit dem Wort seiner Regel und der Stelle.
 */
import { computed, ref } from 'vue'
import { useC4Words } from '../../composables/use-c4-form'
import type { C4ProposalEditing } from '../../composables/use-c4-proposal'
import { refusalText, type C4EditTab } from '../../interactions/c4-edit-form'
import C4EditForms from './C4EditForms.vue'
import C4ProposalBar from './C4ProposalBar.vue'
import './c4-editor.css'

const props = defineProps<{ editing: C4ProposalEditing; viewId: string; selectedId?: string | undefined }>()

const { t } = useC4Words()

const TABS: readonly C4EditTab[] = ['element', 'relation', 'view', 'derive', 'json', 'fresh']
const tab = ref<C4EditTab>('element')

const state = computed(() => props.editing.state.value)
const proposal = computed(() => props.editing.proposal.value)
const status = computed(() =>
  state.value?.stale
    ? t.value.status.stale
    : proposal.value?.edits.length
      ? t.value.status.draft
      : t.value.status.unchanged
)
const refusal = computed(() => {
  const found = props.editing.refusal.value
  return found && refusalText(t.value, found)
})
</script>

<template>
  <div v-if="!editing.editing.value" class="control-row">
    <button type="button" class="button quiet small" data-test="c4-edit" @click="editing.begin()">
      {{ t.edit }}
    </button>
  </div>
  <section v-else class="c4-editor" :aria-label="t.editor" data-test="c4-editor">
    <header class="control-row c4-editor-head">
      <h4>{{ t.editor }}</h4>
      <span class="c4-status" data-test="c4-proposal-status">{{ status }}</span>
      <span v-if="proposal" class="c4-muted" data-test="c4-proposal-base">{{ t.against(proposal.baseVersion) }}</span>
      <span v-if="proposal?.edits.length" class="c4-muted">{{ t.edits(proposal.edits.length) }}</span>
      <span class="spacer" />
      <button type="button" class="button quiet small" data-test="c4-editor-close" @click="editing.close()">
        {{ t.close }}
      </button>
    </header>
    <div class="segmented" role="group" :aria-label="t.editor">
      <button
        v-for="name in TABS"
        :key="name"
        type="button"
        :aria-pressed="tab === name"
        :data-test="`c4-tab-${name}`"
        @click="tab = name"
      >
        {{ t.tabs[name] }}
      </button>
    </div>
    <C4EditForms
      v-if="state"
      :editing="editing"
      :model="state.model"
      :tab="tab"
      :view-id="viewId"
      :selected-id="selectedId"
    />
    <p v-if="refusal" class="c4-refusal" role="alert" data-test="c4-edit-refusal">{{ refusal }}</p>
    <C4ProposalBar :editing="editing" />
  </section>
</template>
