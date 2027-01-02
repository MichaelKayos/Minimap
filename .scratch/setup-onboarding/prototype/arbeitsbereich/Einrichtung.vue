<script setup lang="ts">
/** Vorschau der lokalen Arbeitskopie im Einrichtungsdialog. Der Projektordner bleibt der freigegebene Stand. */
import { computed, ref, watch } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import WorkflowDialog from '@src/renderer/src/components/workflow/WorkflowDialog.vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'

const { state, isOn, load } = useClickdummy()
const t = useMessages()
const project = load ? 'Nordlicht-Dokumentation-und-Systementwurf-der-Entwicklungsumgebung' : 'Nordlicht'
const root = '~/Projekte/' + project
const initial = 'Luis85'
const name = ref(initial)
const error = computed(() => {
  if (!name.value) return 'Gib deinen lokalen Namen ein.'
  if (name.value.length > 81) return 'Kürze deinen Namen auf höchstens 81 Zeichen.'
  if (!/^[a-zA-Z0-9_][a-zA-Z0-9_-]*$/.test(name.value))
    return 'Nutze A–Z, a–z, Ziffern, Unterstriche und Bindestriche. Beginne nicht mit einem Bindestrich.'
  if (isOn('belegt') && name.value.toLowerCase() === initial.toLowerCase())
    return 'Dieser Arbeitsordner existiert schon. Wähle einen anderen Namen.'
  return ''
})
const branch = computed(() => 'workspace/' + name.value)
const folder = computed(() => root + '.worktrees/workspace-' + name.value)
const opened = computed(() => state.value === 'offen')
// Auch ein direkter Link zur Arbeitskopie darf keinen belegten Ordner öffnen.
watch(
  state,
  (next) => {
    if (next === 'offen' && error.value) state.value = 'einrichten'
    else if (next !== 'offen') name.value = initial
  },
  { immediate: true }
)

function submit(): void {
  if (!error.value) state.value = 'offen'
}
</script>

<template>
  <WorkflowDialog
    v-if="state === 'einrichten'"
    class="setup-preview"
    :title="t.setup.dialog.title"
    wide
    @close="state = 'abbruch'"
    @submit="submit"
  >
    <div class="project">
      <AppIcon name="folder" /><strong>{{ project }}</strong>
      <span class="hint">Lokal, ohne Git oder Konto</span>
    </div>
    <div class="field">
      <label class="caption" for="local-name">Dein lokaler Name</label>
      <input
        id="local-name"
        v-model="name"
        type="text"
        required
        autofocus
        autocomplete="off"
        spellcheck="false"
        :aria-invalid="!!error"
        :aria-describedby="error ? 'name-error' : 'copy'"
      />
      <p v-if="error" id="name-error" class="error" role="alert">{{ error }}</p>
    </div>
    <div class="preview">
      <div class="place">
        <AppIcon name="lock" />
        <div>
          <div class="row"><strong>Projektordner</strong><code>main</code><span>Geschützt</span></div>
          <p class="path">{{ root }}</p>
        </div>
      </div>
      <div id="copy" class="place" aria-live="polite">
        <AppIcon name="branch" />
        <div>
          <div class="row">
            <strong>Deine Arbeitskopie</strong
            ><template v-if="!error"><code>{{ branch }}</code><span>Wird geöffnet</span></template>
          </div>
          <p class="path">{{ error ? '—' : folder }}</p>
        </div>
      </div>
    </div>
    <section>
      <h2>Änderungen freigeben</h2>
      <p>
        Jeder Agent startet mit einer eigenen Kopie von <code>main</code>. Du prüfst seinen lokalen Pull Request und
        übernimmst Änderungen in deine Arbeitskopie. Erst mit einem zweiten lokalen Pull Request gibst du sie für
        <code>main</code> frei.
      </p>
    </section>
    <details>
      <summary>Lokale Daten und spätere Verbindungen</summary>
      <p>
        Minimap speichert Einstellungen und lokale Pull Requests in <code>{{ project }}/.minimap/</code>. Deine
        Projektdateien bleiben unverändert.
      </p>
      <p>
        Git und GitHub kannst du später hinzufügen. Über Remote Control verbindest du dein Handy mit diesem Rechner.
      </p>
    </details>
    <template #actions="{ keys }">
      <button type="button" class="button quiet" @click="state = 'abbruch'">
        {{ t.setup.dialog.cancel }} <kbd>{{ keys.cancel }}</kbd>
      </button>
      <button type="submit" class="button primary" :disabled="!!error">
        Lokal einrichten <kbd>{{ keys.submit }}</kbd>
      </button>
    </template>
  </WorkflowDialog>
  <main v-else>
    <section>
      <h1><AppIcon name="folder" /> {{ project }}</h1>
      <p role="status">
        {{
          opened
            ? 'Deine Arbeitskopie ist geöffnet. Kein Agent wurde gestartet.'
            : 'Einrichtung abgebrochen. Der Ordner bleibt unverändert.'
        }}
      </p>
      <p v-if="opened"><code>{{ branch }}</code></p>
      <p class="path">{{ opened ? folder : root }}</p>
      <button class="button" type="button" @click="state = 'einrichten'">
        <AppIcon v-if="opened" name="undo" />{{ opened ? 'Entwurf zurücksetzen' : t.setup.hint.action }}
      </button>
    </section>
  </main>
</template>

<style scoped>
.project,
.row,
h1 {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
}

.project .hint {
  margin-left: auto;
}

strong,
code,
p,
h1 {
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
}

code,
.path {
  font: var(--text-s)/1.5 var(--mono);
}

.preview {
  border-radius: var(--radius-m);
  background: var(--inset);
  border: 1px solid var(--line);
}

.place {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr);
  gap: 8px;
  padding: 12px 14px;
}

.place + .place {
  border-top: 1px solid var(--line);
}

.place svg {
  margin-top: 2px;
  color: var(--muted);
}

.row span,
.path,
section p,
details p {
  color: var(--muted);
}

.row code {
  color: var(--accent);
}

.row span {
  margin-left: auto;
  font-size: var(--text-s);
}

.place .path {
  margin-top: 3px;
}

section p,
details p {
  margin-top: 4px;
  font-size: var(--text-m);
}

details,
.preview {
  flex: none;
}

summary {
  color: var(--accent);
  font-size: var(--text-m);
  cursor: pointer;
}

main {
  display: grid;
  min-height: 100vh;
  place-items: center;
}

main section {
  width: min(460px, calc(100vw - 48px));
}

h1 {
  flex-wrap: nowrap;
  font-size: var(--text-page);
}

main button {
  margin-top: 18px;
}
/* Auf kleinen Fenstern bleibt unter dem Dialog Platz für den Schalter der Werkbank. */
@media (max-width: 820px) {
  .modal-dialog.setup-preview {
    max-height: calc(100vh - 108px);
  }
}
</style>
