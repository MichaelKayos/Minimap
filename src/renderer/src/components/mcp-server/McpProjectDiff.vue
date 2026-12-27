<script setup lang="ts">
/**
 * Der Diff vor dem Schreiben einer Projektdatei (mcp-server/08 aus dem Clickdummy 02, Q22, Q29): Titel, Ordner und
 * Datei, die Zeilen (`DiffBody`, lange Zeilen brechen um) und die Antworten. „Ersetzen“ und „Entfernen“ sind als
 * gefährliche Aktion gestaltet. Hat sich die Datei nach dem Diff geändert, bleibt der Dialog offen, nennt das und zeigt
 * den neuen Stand. Der Dialog schreibt nichts; er meldet `confirm` oder `close`.
 */
import type { DiffView } from '../../../../shared/git/diff-lines'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
import DiffBody from '../ui/DiffBody.vue'
import ModalDialog from '../ui/ModalDialog.vue'

defineProps<{
  title: string
  /** Ordner und Datei, etwa `nordlicht/.mcp.json`. */
  path: string
  confirm: string
  danger: boolean
  view: DiffView
  /** Die Datei änderte sich nach dem gezeigten Diff (`file-changed`). */
  changed: boolean
  /** Das Schreiben läuft; Esc schließt dann nicht. */
  busy: boolean
}>()
const emit = defineEmits<{ confirm: []; close: [] }>()

const t = useMessages()
</script>

<template>
  <ModalDialog
    v-slot="{ close }"
    :busy="busy"
    class="modal-dialog question-dialog mcp-diff-dialog"
    role="alertdialog"
    aria-labelledby="mcp-diff-title"
    @close="emit('close')"
  >
    <header class="dialog-heading">
      <div>
        <h1 id="mcp-diff-title">{{ title }}</h1>
        <p class="subtitle">
          <code>{{ path }}</code>
        </p>
      </div>
      <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="close">
        <AppIcon name="close" />
      </button>
    </header>
    <p v-if="changed" class="detail" role="status">{{ t.mcpServer.diff.changed }}</p>
    <DiffBody
      :label="t.mcpServer.diff.label"
      :view="view"
      :truncated="false"
      :failure="undefined"
      :words="{ binary: '', empty: t.mcpServer.diff.empty, truncated: '' }"
      wrap
    />
    <div class="actions">
      <button type="button" class="button quiet" autofocus :disabled="busy" @click="close">
        {{ t.mcpServer.diff.cancel }}
      </button>
      <button
        type="button"
        class="button"
        :class="danger ? 'danger' : 'primary'"
        :disabled="busy"
        @click="emit('confirm')"
      >
        {{ confirm }}
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
.mcp-diff-dialog {
  width: min(720px, calc(100vw - 24px));
}

.mcp-diff-dialog[open] {
  display: flex;
  flex-direction: column;
}

/* Die Wurzel von DiffBody trägt den Bereich dieser Komponente mit. */
.mcp-diff-dialog .diff {
  max-height: min(420px, 55vh);
  padding-bottom: 8px;
}

.subtitle code {
  font: var(--text-s) var(--mono);
  overflow-wrap: anywhere;
}
</style>
