<script setup lang="ts">
/**
 * Der Editor einer Rückmeldung in der Spalte (design-studio/15, Clickdummy C10):
 * Route, Viewport und Ziel als Fakten, darüber bei einer Ablehnung „Inzwischen
 * geändert · r{n}“ mit dem aktuellen Text oder „Inzwischen gelöscht“, darunter
 * der Kommentar (1–2.000 Zeichen). Der Entwurf bleibt bei jeder Ablehnung.
 */
import { computed, nextTick, onMounted, useTemplateRef } from 'vue'
import { MAX_COMMENT, commentOf } from '../../../../shared/studio/note'
import { roleWord } from '../../browser/marking'
import { presetOf } from '../../browser/viewport'
import { useMessages } from '../../composables/use-i18n'
import { useStudioNotesStore } from '../../stores/studio-notes'
import StudioNoteConflict from './StudioNoteConflict.vue'
import StudioNoteResult from './StudioNoteResult.vue'
import StudioNoteTargets from './StudioNoteTargets.vue'
import './studio-sheet.css'

const store = useStudioNotesStore()
const t = useMessages()
const field = useTemplateRef<HTMLTextAreaElement>('field')

const words = computed(() => t.value.studio.notes)
const fields = computed(() => store.draftNote)
const text = computed(() => store.draft?.text ?? '')
const no = computed(() => (fields.value ? store.numbers.get(fields.value.id) : undefined))
const editing = computed(() => (fields.value?.editing ? store.find(fields.value.id) : undefined))
const title = computed(() =>
  fields.value?.editing ? words.value.editor.edit(no.value ?? '') : words.value.editor.fresh
)
const target = computed(() => {
  const now = fields.value
  if (!now) return ''
  if (now.area) return words.value.editor.areaAt(now.area.width, now.area.height, now.area.x, now.area.y)
  return (now.targets ?? [])
    .map(({ role, name }) => {
      const word = roleWord(t.value.browser.marking.roles, role)
      return name ? words.value.editor.targetNamed(word, name) : word
    })
    .join(', ')
})
/** „Desktop · 1440 × 900“ bei einem Preset, sonst nur die Größe (Clickdummy C10). */
const viewport = computed(() => {
  const size = fields.value?.viewport
  if (!size) return ''
  const words = t.value.browser.viewport
  const preset = presetOf(size)
  const text = words.size(size.width, size.height)
  return preset ? `${words[preset]} · ${text}` : text
})
const reason = computed(() => {
  if (store.discardFailed) return words.value.editor.discardFailed
  const why = store.problem
  if (!why) return undefined
  const reasons: Partial<Record<string, string>> = t.value.studio.reasons
  return reasons[why] ?? t.value.studio.reasons.other
})
const nextReview = computed(() => (editing.value?.review === 'resolved' ? 'open' : 'resolved'))
/** Bei „Inzwischen geändert“ oder „gelöscht“ lehnte der Stand das Speichern schon ab: dann zählt der Weg der Ablehnung (C10). */
const canSave = computed(() => commentOf(text.value) !== undefined && !store.saving && !store.conflict)

onMounted(async () => {
  await nextTick()
  field.value?.focus({ preventScroll: true })
})

function keydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault()
    void store.save()
  } else if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    void store.cancel()
  }
}
</script>

<template>
  <div v-if="fields" class="note-editor studio-sheet" data-note-editor>
    <h2>{{ title }}</h2>
    <dl class="facts">
      <dt>{{ words.editor.route }}</dt>
      <dd class="mono">{{ fields.route }}</dd>
      <dt>{{ words.editor.viewport }}</dt>
      <dd>{{ viewport }}</dd>
      <dt>{{ words.editor.target }}</dt>
      <dd>{{ target || '–' }}</dd>
    </dl>
    <StudioNoteTargets v-if="editing" :note-id="editing.id" />
    <StudioNoteResult v-if="editing" :note-id="editing.id" />
    <StudioNoteConflict />
    <textarea
      ref="field"
      class="comment-field"
      :value="text"
      :readonly="store.saving"
      :maxlength="MAX_COMMENT"
      :aria-label="words.editor.comment"
      :placeholder="words.editor.comment"
      @input="store.setText(($event.target as HTMLTextAreaElement).value)"
      @keydown="keydown"
    />
    <span v-if="reason" class="reason" role="alert" data-note-problem>{{ reason }}</span>
    <span class="chars">{{ words.editor.chars(text.length) }}</span>
    <div v-if="editing" class="actions">
      <button type="button" class="button" :disabled="store.saving" @click="store.setReview(editing.id, nextReview)">
        {{ nextReview === 'open' ? words.reopen : words.resolve }}
      </button>
      <button type="button" class="button" :disabled="store.saving" @click="store.remove(editing.id)">
        {{ words.delete }}
      </button>
    </div>
    <div class="actions end">
      <button type="button" class="button" :disabled="store.saving" data-note-discard @click="store.cancel()">
        {{ store.discardFailed ? words.editor.retryDiscard : words.editor.cancel }}
      </button>
      <button
        type="button"
        class="button"
        :class="{ primary: !store.conflict }"
        :disabled="!canSave"
        data-note-save
        @click="store.save()"
      >
        {{ words.editor.save }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.note-editor {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  padding: 8px 10px;
  overflow: auto;
}

.mono {
  font-family: var(--mono);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.actions.end {
  justify-content: flex-end;
}

.comment-field {
  min-height: 120px;
}

.chars {
  align-self: flex-end;
  color: var(--hidden);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

.reason {
  color: var(--red);
  font-size: var(--text-s);
  font-weight: 600;
}
</style>
