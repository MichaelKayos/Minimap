<script setup lang="ts">
/**
 * Die Übernahme einer beantworteten Fragerunde in ihr Dokument (agent-driven-interactions/16, 38, Q45), getrennt vom
 * Senden: Art und Pfad des Ziels, „Übernahme prüfen“ zeigt Fassung und Diff, erst „Übernehmen“ schreibt.
 * „Abbrechen“ schreibt nichts. Der Stand steht als Wort da (Übernommen, Bereits übernommen), ein Problem als Meldung
 * an der Vorschau.
 */
import { computed } from 'vue'
import type { DocumentKind } from '../../../../shared/interactions/document-target'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { LinkTarget } from '../../../../shared/interactions/links'
import { useGrillingAdoption } from '../../composables/use-grilling-adoption'
import { useMessages } from '../../composables/use-i18n'
import { adoptionProblemWord } from '../../interactions/adoption-view'
import DiffBody from '../ui/DiffBody.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'

/** `link`: das verknüpfte Ticket als Ziel statt des Dokuments aus dem Inhalt (Ticket 38). */
/** `pointer`: bei einer Konfiguration die Stelle des Mitglieds, das die Übernahme setzt. */
const props = defineProps<{
  item: FrameItem
  kind: DocumentKind
  path: string
  pointer?: string | undefined
  link?: LinkTarget | undefined
}>()

const t = useMessages()
const words = computed(() => t.value.interactions.adoption)
const { phase, preview, problem, written, review, cancel, confirm } = useGrillingAdoption(
  () => props.item,
  () => props.link
)

const status = computed(() => {
  if (phase.value !== 'done') return undefined
  return written.value === true ? words.value.adopted : words.value.unchanged
})
const shown = computed(() => (phase.value === 'review' || phase.value === 'writing' ? preview.value : undefined))
</script>

<template>
  <section class="adoption" :aria-label="words.kinds[kind]" :data-path="path" data-test="grilling-adoption">
    <div class="head">
      <span class="label">{{ words.kinds[kind] }}</span>
      <code class="path" dir="ltr">{{ path }}</code>
      <code v-if="pointer" class="path" dir="ltr" data-test="adoption-pointer">{{ pointer }}</code>
      <span v-if="status" class="status" role="status" data-test="adoption-status">{{ status }}</span>
    </div>
    <p v-if="problem" class="problem" role="alert" data-test="adoption-problem">
      {{ adoptionProblemWord(problem, t.interactions) }}
    </p>
    <LoadingNotice v-if="phase === 'loading'" :label="words.loading" />
    <template v-else-if="shown">
      <p class="muted" data-test="adoption-version">
        {{ shown.fileVersion === null ? words.draftNew(shown.version) : words.draft(shown.version) }}
      </p>
      <DiffBody
        :label="words.diff(shown.path)"
        :view="shown.diff"
        :truncated="false"
        :failure="undefined"
        :words="{ binary: '', empty: words.unchanged, truncated: '' }"
        wrap
      />
      <div class="actions">
        <button type="button" class="button quiet" :disabled="phase === 'writing'" @click="cancel">
          {{ words.cancel }}
        </button>
        <button
          type="button"
          class="button primary"
          :disabled="phase === 'writing'"
          data-test="adoption-confirm"
          @click="confirm"
        >
          {{ words.confirm }}
        </button>
      </div>
    </template>
    <div v-else-if="phase === 'idle'" class="actions">
      <button type="button" class="button" data-test="adoption-review" @click="review()">{{ words.review }}</button>
    </div>
  </section>
</template>

<style scoped>
.adoption {
  display: grid;
  gap: 8px;
  min-width: 0;
  padding-top: 8px;
  border-top: 1px solid var(--line);
}

.head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
  min-width: 0;
}

.label {
  font-weight: 600;
}

.path {
  overflow-wrap: anywhere;
}

.status,
.muted {
  color: var(--muted);
  font-size: var(--text-s);
}

.problem {
  margin: 0;
  color: var(--red);
}

.muted {
  margin: 0;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
