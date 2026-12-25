<script setup lang="ts">
/**
 * Die Vorschau des Auftrags über der Liste (design-studio/17, N2, Clickdummy
 * C12): Session mit Status als Wort, Datei, Anweisung, die gewählten
 * Rückmeldungen mit Nummer und Revision und der Text der Datei. Kein eigener
 * Dialog. Der Knopf sagt, was geschieht: „Senden“ bei *frei*, „Einreihen“ bei
 * *läuft* und *braucht dich*, „Fortsetzen und senden“ bei einer beendeten Session.
 */
import { computed } from 'vue'
import { handoffText, HANDOFFS_PATH, MAX_INSTRUCTION } from '../../../../shared/studio/handoff'
import { useMessages } from '../../composables/use-i18n'
import { sessionStatusWord, titleOf } from '../../sessions/status'
import { useStudioDesignSystemsStore } from '../../stores/studio-design-systems'
import { useStudioHandoffsStore } from '../../stores/studio-handoffs'
import { problemText } from '../../studio/handoffs'
import { handoffDesignFile } from '../../studio/design-system-tab'
import AppIcon from '../ui/AppIcon.vue'
import './studio-sheet.css'

const store = useStudioHandoffsStore()
const designSystems = useStudioDesignSystemsStore()
const t = useMessages()

const words = computed(() => t.value.studio.handoff)
const open = computed(() => store.preview)
const file = computed(() => (open.value ? `${HANDOFFS_PATH}/${open.value.id}.md` : ''))
const label = computed(
  () => ({ send: words.value.send, enqueue: words.value.enqueue, resume: words.value.resumeAndSend })[store.action]
)
const reason = computed(() => {
  // Scheiterte der Auftrag in der Zeile darüber, steht der Grund dort.
  if (!store.problem || (store.problemOf && store.problemOf !== open.value?.id)) return undefined
  return problemText(store.problem, t.value.studio, words.value.reasons.other)
})
/** Die Verweiszeile eines verknüpften Prototyps (D12), hier relativ zum Ordner des Fensters. */
const designFile = computed(() => handoffDesignFile(store.prototype, designSystems.systems))
/** Der Text, wie er in die Datei käme; die Zeit und den Pfad je Session setzt erst der Hauptprozess. */
const text = computed(() => {
  const entry = store.prototype
  if (!open.value || !entry) return ''
  return handoffText(
    {
      id: open.value.id,
      prototype: entry,
      createdAt: '…',
      instruction: open.value.instruction,
      items: store.items.map(({ note, no }) => ({ no, note })),
      designFile: designFile.value
    },
    words.value.document
  )
})
const canSend = computed(
  () => !!open.value?.instruction.trim() && !store.tooMany && store.items.length > 0 && !store.pending
)

function keydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault()
    void store.send()
  } else if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    store.close()
  }
}
</script>

<template>
  <div v-if="open" class="handoff-preview studio-sheet" data-handoff-preview>
    <div class="head">
      <button type="button" class="icon-button" :aria-label="words.back" :title="words.back" @click="store.close()">
        <AppIcon name="back" />
      </button>
      <h2>{{ words.heading }}</h2>
    </div>
    <span v-if="store.tooMany" class="reason" role="alert">{{ words.tooMany(store.items.length) }}</span>
    <dl class="facts">
      <dt>{{ words.session }}</dt>
      <dd v-if="store.session" :class="`status-${store.session.status}`" data-handoff-session>
        {{ titleOf(store.session) }} · <span class="status-word">{{ sessionStatusWord(store.session.status) }}</span>
      </dd>
      <dd v-else>{{ words.noSession }}</dd>
      <dt>{{ words.file }}</dt>
      <dd class="mono">{{ file }}</dd>
    </dl>
    <label class="field">
      <span class="caption">{{ words.instruction }}</span>
      <textarea
        :value="open.instruction"
        :maxlength="MAX_INSTRUCTION"
        rows="3"
        @input="store.setInstruction(($event.target as HTMLTextAreaElement).value)"
        @keydown="keydown"
      />
    </label>
    <p class="caption">{{ words.items(store.items.length) }}</p>
    <ul class="items">
      <li v-for="{ note, no } in store.items" :key="note.id" data-handoff-item>
        <span class="no">{{ no }}</span>
        <span class="comment">{{ note.comment }}</span>
        <span class="revision">{{ t.studio.notes.revision(note.revision) }}</span>
      </li>
    </ul>
    <details>
      <summary class="caption">{{ words.text }}</summary>
      <pre class="text">{{ text }}</pre>
    </details>
    <span v-if="reason" class="reason" role="alert" data-handoff-problem>{{ reason }}</span>
    <div class="actions">
      <button type="button" class="button" @click="store.close()">{{ words.cancel }}</button>
      <button type="button" class="button primary" :disabled="!canSend" data-handoff-send @click="store.send()">
        {{ label }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.handoff-preview {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 70%;
  padding: 8px 10px;
  overflow: auto;
  border-bottom: 1px solid var(--line);
}

.head {
  display: flex;
  align-items: center;
  gap: 6px;
}

.caption {
  color: var(--muted);
  font-size: var(--text-s);
}

.status-needs-you .status-word {
  color: var(--amber);
}

.status-running .status-word {
  color: var(--blue);
}

.mono,
.text {
  font-family: var(--mono);
}

.field {
  display: grid;
  gap: 4px;
}

p.caption {
  margin: 0;
}

.items {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--text-m);
}

.items li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 8px;
}

.no,
.revision {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.comment {
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.text {
  max-height: 240px;
  margin: 4px 0 0;
  padding: 6px 8px;
  overflow: auto;
  font-size: var(--text-s);
  white-space: pre-wrap;
  background: var(--inset);
  border-radius: var(--radius-m);
}

.reason {
  color: var(--red);
  font-size: var(--text-s);
  font-weight: 600;
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}
</style>
