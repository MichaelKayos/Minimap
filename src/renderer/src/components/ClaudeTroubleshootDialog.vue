<script setup lang="ts">
/**
 * Das Fenster zur Fehlerbehebung, wenn die Prüfung von Claude Code scheiterte
 * (app-rahmen/32): was fehlt, der Befehl zum Installieren oder Aktualisieren,
 * die Meldung und „Erneut prüfen“. Die Warnung im Statusbereich unten rechts
 * öffnet es, ebenso jeder Versuch, ohne Claude Code eine Session zu starten.
 */
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import type { ClaudeProblem } from '../../../shared/claude-check'
import { api } from '../app/api'
import { useMessages } from '../i18n'
import AppIcon from './AppIcon.vue'

const props = defineProps<{ problem: ClaudeProblem; checking: boolean }>()
const emit = defineEmits<{ retry: []; close: [] }>()
const t = useMessages()
const dialog = useTemplateRef('dialog')
/** Wo der Befehl hingehört: unter Windows PowerShell, sonst das Terminal (U18). */
const howTo = computed(() => {
  const texts = t.value.sessionDialogs.startupHint
  return texts[props.problem.fix.kind](texts.shell[api.host.id])
})
/** Die Seite zur Installation. Links öffnet der Hauptprozess im Browser. */
const HELP_URL = 'https://code.claude.com/docs/en/setup'

/** Der Link öffnet die Seite im Browser des Systems; ein Fenster der App geht nicht (app-rahmen/33). */
function openHelp(): void {
  api.app.openExternal({ url: HELP_URL })
}
const copied = ref(false)
let copiedTimer: ReturnType<typeof setTimeout> | undefined

async function copy(): Promise<void> {
  copied.value = (await api.clipboard.writeText(props.problem.fix.command)).ok
  if (!copied.value) return
  clearTimeout(copiedTimer)
  copiedTimer = setTimeout(() => (copied.value = false), 2000)
}

onMounted(() => dialog.value!.showModal())
</script>

<template>
  <dialog
    ref="dialog"
    class="modal-dialog simple-dialog claude-troubleshoot"
    aria-labelledby="claude-troubleshoot-title"
    @cancel.prevent="emit('close')"
  >
    <header class="dialog-heading">
      <h1 id="claude-troubleshoot-title">{{ t.sessionDialogs.startupHint.title }}</h1>
      <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="emit('close')">
        <AppIcon name="close" />
      </button>
    </header>
    <div class="hint">
      <p class="missing">{{ problem.missing }}</p>
      <p>{{ t.sessionDialogs.startupHint.intro }}</p>
      <template v-if="problem.fix.command">
        <p>{{ howTo }}</p>
        <div class="command-row">
          <pre class="command">{{ problem.fix.command }}</pre>
          <button type="button" class="button copy" @click="copy">
            {{ copied ? t.sessionDialogs.startupHint.copied : t.sessionDialogs.startupHint.copy }}
          </button>
        </div>
      </template>
      <p v-if="problem.fix.kind === 'install'">
        <a :href="HELP_URL" rel="noreferrer" @click.prevent="openHelp">{{ t.sessionDialogs.startupHint.help }}</a>
      </p>
      <template v-if="problem.details">
        <p class="muted">{{ t.sessionDialogs.startupHint.details }}</p>
        <pre class="muted details">{{ problem.details }}</pre>
      </template>
    </div>
    <div class="actions">
      <button type="button" class="button quiet" @click="emit('close')">
        {{ t.sessionDialogs.startupHint.close }} <kbd>Esc</kbd>
      </button>
      <button type="button" class="button primary retry" :disabled="checking" @click="emit('retry')">
        {{ checking ? t.sessionDialogs.startupHint.checking : t.sessionDialogs.startupHint.retry }}
      </button>
    </div>
  </dialog>
</template>

<style scoped>
/* Rahmen, Kopf und Knopfleiste: `modal-dialog` und `simple-dialog` in dialog.css. */
.claude-troubleshoot {
  width: min(640px, calc(100vw - 24px));
}

.hint {
  padding: 4px 16px 8px;
}

.actions {
  justify-content: flex-end;
}

p {
  margin: 8px 0;
  color: var(--muted);
}

.missing {
  color: var(--text);
}

.command-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.command-row pre {
  flex: 1;
  margin: 0;
}

a {
  color: var(--accent);
}

pre {
  padding: 10px 12px;
  color: var(--accent);
  font-family: var(--mono);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: all;
}

.details {
  max-height: 200px;
  overflow: auto;
  user-select: text;
}

.muted {
  color: var(--muted);
}
</style>
