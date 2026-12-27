<script setup lang="ts">
/**
 * Die Aktionen am Beleg einer gewählten Zeile im Datenknoten (agent-driven-interactions/37): „Stelle öffnen“ öffnet
 * die Datei der genannten Quelle an der Zeile, wenn der Hauptprozess sie als Datei der Umgebung bestätigt; sonst
 * steht das als Wort da. „Kommentieren“ öffnet ein Feld; erst „Kommentar senden“ geht als `feedback` mit dem Anker
 * der Zeile an den Agenten.
 */
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { api } from '../../app/api'
import { appShortcut } from '../../app/shortcut'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { dataAnchor, type ComposeDataNode } from '../../../../shared/interactions/quick/compose-data'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { useOpenFile } from '../../composables/use-open-file'
import { sourceTarget } from '../../interactions/compose-data-view'
import { dataCellText } from '../../sessions/native-data-view'
import { useInteractionsStore } from '../../stores/interactions'

const props = defineProps<{ item: FrameItem; node: ComposeDataNode; rowId: string; disabled?: boolean }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.composeData)
const store = useInteractionsStore()
const openFile = useOpenFile()
const field = useTemplateRef<HTMLTextAreaElement>('field')

const row = computed(() => props.node.rows.find((item) => item.rowId === props.rowId))
const target = computed(() => row.value && sourceTarget(props.node, row.value))
const name = computed(() => (row.value && dataCellText(row.value.cells[0] ?? null, currentLocale())) ?? props.rowId)
/** Warum die Stelle nicht aufging: Datei nicht in der Umgebung oder Abruf gescheitert. */
const notOpened = ref<'notFound' | 'openFailed'>()
const writing = ref(false)
const text = ref('')
const sent = ref(false)

// Eine andere Zeile: Stand des Öffnens und des Kommentars gelten nicht mehr.
watch(
  () => props.rowId,
  () => {
    notOpened.value = undefined
    writing.value = false
    sent.value = false
    text.value = ''
  }
)

async function open(): Promise<void> {
  const shown = target.value
  if (!shown) return
  notOpened.value = undefined
  const found = await api.explorer.existingFiles([shown.path]).catch(() => undefined)
  const entry = found?.[0]
  if (!entry) {
    notOpened.value = found ? 'notFound' : 'openFailed'
    return
  }
  await openFile(entry, shown.target)
}

async function write(): Promise<void> {
  writing.value = true
  sent.value = false
  await nextTick()
  field.value?.focus()
}

async function send(): Promise<void> {
  const comment = text.value.trim()
  if (!comment) return
  if (!(await store.comment(props.item, dataAnchor(props.node.id, props.rowId), comment))) return
  writing.value = false
  text.value = ''
  sent.value = true
}

/** Strg/Cmd+Enter im Feld sendet den Kommentar, nie die Hauptaktion des Rahmens darüber. */
function sendKey(event: KeyboardEvent): void {
  if (event.isComposing || !event[appShortcut.modifier]) return
  event.preventDefault()
  event.stopPropagation()
  void send()
}
</script>

<template>
  <div class="compose-data-actions">
    <div class="control-row">
      <button v-if="target" class="button quiet small" type="button" data-test="open-source" @click="open">
        {{ target.current ? t.openCurrent : t.openSource }}
      </button>
      <span v-if="notOpened" class="note" role="status">{{ t[notOpened] }}</span>
      <button
        v-if="!writing"
        class="button quiet small"
        type="button"
        data-test="comment"
        :disabled="disabled"
        @click="write"
      >
        {{ t.comment }}
      </button>
      <span v-if="sent" class="note" role="status">{{ t.commented }}</span>
    </div>
    <form v-if="writing" class="comment" @submit.prevent="send">
      <textarea
        ref="field"
        v-model="text"
        rows="2"
        maxlength="2000"
        :aria-label="t.commentLabel(name)"
        :disabled="disabled"
        @keydown.enter="sendKey"
      />
      <div class="control-row">
        <button class="button small" type="submit" :disabled="disabled || !text.trim()">{{ t.sendComment }}</button>
        <button class="button quiet small" type="button" @click="writing = false">{{ t.cancel }}</button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.compose-data-actions,
.comment {
  display: grid;
  gap: 6px;
}
.comment textarea {
  width: 100%;
  resize: vertical;
}
.note {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
