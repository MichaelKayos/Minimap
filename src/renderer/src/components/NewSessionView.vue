<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Failure } from '../../../shared/failure'
import type { StartPhase } from '../../../shared/session-progress'
import { startPhaseLabel } from '../status'
import AppIcon from './AppIcon.vue'
import LoadingNotice from './LoadingNotice.vue'

/**
 * Das Vollbild einer neuen Session, solange sie keine ID hat: während des
 * Starts und, wenn er scheitert, mit der Meldung.
 */
const props = defineProps<{ phase: StartPhase; failure?: Failure | undefined }>()
defineEmits<{ back: []; retry: [] }>()

const copyStatus = ref('')

/** Der Befehl, den man in einem Terminal selbst ausführen soll, falls es einen gibt. */
const command = computed(() =>
  props.failure && 'command' in props.failure ? props.failure.command : undefined
)

watch(() => props.failure, () => {
  copyStatus.value = ''
})

async function copyCommand(command: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(command)
    copyStatus.value = 'Befehl kopiert.'
  } catch {
    copyStatus.value = 'Befehl konnte nicht kopiert werden. Du kannst ihn markieren und kopieren.'
  }
}
</script>

<template>
  <div class="new-session-view">
    <header class="bar">
      <button type="button" class="button quiet back" title="Zurück zum Raster" @click="$emit('back')">
        <AppIcon name="back" /> Raster
      </button>
    </header>
    <div v-if="failure" class="state">
      <h1 class="title">Die neue Session ließ sich nicht starten.</h1>
      <p class="failure" role="alert">{{ failure.message }}</p>
      <section v-if="failure.kind === 'workspace-trust'" class="workspace-trust" aria-labelledby="trust-title">
        <h2 id="trust-title">Ordner in Claude Code bestätigen</h2>
        <p>Öffne ein Terminal (unter Windows PowerShell) und führe den Befehl aus.</p>
        <pre><code>{{ command }}</code></pre>
        <p>Bestätige den Ordner in Claude Code, wenn du ihm vertraust. Klicke danach auf „Erneut versuchen“.</p>
      </section>
      <section v-else-if="failure.kind === 'bypass-disclaimer'" class="workspace-trust" aria-labelledby="bypass-title">
        <h2 id="bypass-title">„Ohne jede Rückfrage“ in Claude Code bestätigen</h2>
        <p>
          Claude Code startet eine Session ohne Rückfragen erst im Hintergrund, wenn du den Hinweis dazu einmal
          selbst bestätigt hast. Öffne ein Terminal (unter Windows PowerShell) und führe den Befehl aus.
        </p>
        <pre><code>{{ command }}</code></pre>
        <p>Lies den Hinweis und bestätige ihn, wenn du einverstanden bist. Beende Claude Code danach und klicke auf „Erneut versuchen“.</p>
      </section>
      <div class="actions">
        <button
          v-if="command"
          type="button"
          class="button"
          @click="copyCommand(command)"
        >
          Befehl kopieren
        </button>
        <button type="button" class="button primary" @click="$emit('retry')">Erneut versuchen</button>
      </div>
      <p v-if="copyStatus" role="status">{{ copyStatus }}</p>
    </div>
    <div v-else class="state">
      <h1 class="title">Neue Session wird gestartet</h1>
      <LoadingNotice class="progress" :label="startPhaseLabel[phase]" />
      <p>Der Start läuft weiter, wenn du zum Raster zurückkehrst.</p>
    </div>
  </div>
</template>

<style scoped>
.new-session-view {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.bar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  min-height: 48px;
  box-sizing: border-box;
  padding: 6px 14px;
  border-bottom: 1px solid var(--line);
}

.back {
  padding-inline: 8px;
}

.state {
  max-width: 70ch;
  min-height: 0;
  padding: 28px 22px;
  overflow: auto;
}

.title {
  margin: 0;
  font-size: 27px;
  line-height: 1.2;
  letter-spacing: -0.035em;
}

.state p {
  margin: 8px 0 14px;
  color: var(--muted);
}

.failure {
  overflow-wrap: anywhere;
}

.progress {
  margin: 14px 0 0;
}

.workspace-trust h2 {
  margin: 20px 0 0;
  font-size: 16px;
}

.workspace-trust pre {
  padding: 10px;
  color: var(--accent);
  font-family: var(--mono);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: 7px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
