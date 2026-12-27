<script setup lang="ts">
/**
 * Entwurf der Startseite mit Sandbox-Projekten (sandbox-projekt/02, 03, 04, 06). Kopf, Texte und Karten der Ordner
 * sind die echten (BrandLogo, RecentCard, Katalog `start`); neu sind der Knopf „Sandbox-Projekt“, die Karte eines
 * Sandbox-Projekts (SandboxCard.vue) und die Rückfrage beim Beenden (SandboxQuitDialog.vue). Was Minimap schreiben
 * würde, steht im Protokoll des Panels, nicht in der App.
 */
import { computed, ref, watch } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import BrandLogo from '@src/renderer/src/components/frame/BrandLogo.vue'
import RecentCard from '@src/renderer/src/components/start/RecentCard.vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import ModalDialog from '@src/renderer/src/components/ui/ModalDialog.vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { folders, sandbox, sandboxRoot, type SandboxEntry } from './daten'
import SandboxCard from './SandboxCard.vue'
import SandboxQuitDialog, { type SandboxChoice } from './SandboxQuitDialog.vue'
import { sandboxTexts } from './texte'

const workbench = useClickdummy()
const { state } = workbench
const app = useMessages()
const t = sandboxTexts(workbench.language)
const host = workbench.host
const now = Date.now()
const long = workbench.isOn('lange-namen')

const longName = (name: string): string => (long ? `${name} · Experiment mit einem sehr langen Namen für die Karte` : name)

function sandboxesOf(name: string): SandboxEntry[] {
  if (name === 'leer') return []
  if (name === 'verwaist' || name === 'loeschen')
    return [
      sandbox(host, now, 'k3x9qa', '19.12. 16:40', { held: 'orphaned', changes: 5, worktrees: 1, sessions: 0 }),
      sandbox(host, now, 'p7m2dw', '18.12. 09:12', {
        held: 'not-deleted',
        changes: 2,
        worktrees: 0,
        sessions: 0,
        outside: true
      })
    ]
  const open = [
    sandbox(
      host,
      now,
      'a4f8rt',
      '20.12. 10:05',
      { held: 'open', changes: 3, worktrees: 1, sessions: 1 },
      longName('Sandbox · 20.12. 10:05')
    ),
    sandbox(host, now, 'b2c6yh', '20.12. 11:30', { held: 'open', changes: 2, worktrees: 0, sessions: 0 })
  ]
  if (name === 'beenden' && workbench.isOn('aussen'))
    open.push(
      sandbox(host, now, 'e9n1zu', '20.12. 11:52', { held: 'open', changes: 0, worktrees: 0, sessions: 0, outside: true })
    )
  return open
}

const recent = ref(state.value === 'leer' ? [] : folders(host, now, workbench.load).map((entry) => ({ ...entry, name: longName(entry.name) })))
const sandboxes = ref<SandboxEntry[]>(sandboxesOf(state.value))
watch(state, (name) => {
  sandboxes.value = sandboxesOf(name)
  recent.value = name === 'leer' ? [] : folders(host, now, workbench.load)
})

const empty = computed(() => !recent.value.length && !sandboxes.value.length)
/** Verwaiste zuerst: Sie brauchen dich (Entscheidung 14). */
const ordered = computed(() =>
  [...sandboxes.value].sort((a, b) => Number(a.held === 'open') - Number(b.held === 'open') || b.openedAt - a.openedAt)
)
/** In der Rückfrage stehen nur Sandboxes, bei denen etwas verloren ginge oder läuft (Entscheidung 8). */
const asked = computed(() => sandboxes.value.filter((entry) => entry.changes || entry.sessions || entry.outside))
const removing = computed(() => (state.value === 'loeschen' ? sandboxes.value.find((entry) => entry.held === 'orphaned') : undefined))
const pending = ref<SandboxEntry>()
const target = computed(() => removing.value ?? pending.value)

let counter = 0
function create(): void {
  counter += 1
  const entry = sandbox(host, Date.now(), `neu${counter}`, 'jetzt', { held: 'open', changes: 0, worktrees: 0, sessions: 0 })
  workbench.record({
    channel: 'sandbox.create',
    payload: { root: sandboxRoot(host), content: 'einrichtung', language: workbench.language, git: 'init + erster Commit' }
  })
  sandboxes.value = [{ ...entry, openedAt: Date.now() }, ...sandboxes.value]
}

const keptPath = (entry: SandboxEntry): string =>
  (host === 'win32' ? 'C:\\Projekte\\' : host === 'darwin' ? '/Users/alex/Projekte/' : '/home/alex/projekte/') +
  entry.id

function keep(entry: SandboxEntry): void {
  workbench.record({ channel: 'sandbox.keep', payload: { id: entry.id, from: entry.path, to: keptPath(entry) } })
  sandboxes.value = sandboxes.value.filter((item) => item.id !== entry.id)
  recent.value = [{ name: entry.id, path: keptPath(entry), openedAt: Date.now() }, ...recent.value]
}

function remove(entry: SandboxEntry): void {
  workbench.record({ channel: 'sandbox.remove', payload: { id: entry.id, path: entry.path, worktrees: entry.worktrees } })
  sandboxes.value = sandboxes.value.filter((item) => item.id !== entry.id)
  pending.value = undefined
  if (state.value === 'loeschen') state.value = 'verwaist'
}

function cancelRemove(): void {
  pending.value = undefined
  if (state.value === 'loeschen') state.value = 'verwaist'
}

function quit(choices: Record<string, SandboxChoice>): void {
  workbench.record({ channel: 'app.quit', payload: { sandboxes: choices } })
  state.value = 'start'
}

function open(path: string): void {
  workbench.record({ channel: 'environments.open', payload: { path } })
}
</script>

<template>
  <main class="start">
    <header>
      <BrandLogo class="logo" />
      <h1 class="page-title">{{ app.start.title }}</h1>
      <span class="buttons">
        <button type="button" class="button" @click="create">
          <AppIcon name="spark" />
          {{ t.create }}
        </button>
        <button type="button" class="button primary" @click="open('(Dialog)')">
          <AppIcon name="plus" />
          {{ app.start.openFolder }}
        </button>
      </span>
      <p class="intro">{{ app.start.intro }}</p>
    </header>

    <div class="section-head">
      <h2 id="recent-heading">{{ app.start.recent }}</h2>
    </div>

    <div v-if="empty" class="state empty">
      <p class="empty-title">{{ app.start.noEnvironments }}</p>
    </div>
    <ul v-else class="cards" aria-labelledby="recent-heading">
      <SandboxCard
        v-for="entry in ordered"
        :key="entry.id"
        :entry="entry"
        :t="t"
        @open="open(entry.path)"
        @keep="keep(entry)"
        @remove="pending = entry"
      />
      <RecentCard
        v-for="environment in recent"
        :key="environment.path"
        :environment="environment"
        @open="open(environment.path)"
      />
    </ul>

    <SandboxQuitDialog v-if="state === 'beenden'" :sandboxes="asked" :t="t" @quit="quit" @cancel="state = 'start'" />

    <ModalDialog
      v-if="target"
      v-slot="{ close, answer }"
      once
      required
      class="modal-dialog question-dialog"
      role="alertdialog"
      aria-labelledby="sandbox-remove-title"
      @close="cancelRemove"
    >
      <header class="dialog-heading">
        <h1 id="sandbox-remove-title">{{ t.removeTitle(target.name) }}</h1>
        <button type="button" class="button quiet close" :aria-label="t.cancel" @click="close">
          <AppIcon name="close" />
        </button>
      </header>
      <p class="detail">
        {{ target.changes ? t.changes(target.changes) : t.unchanged }}<template v-if="target.worktrees">
          · {{ t.worktrees(target.worktrees) }}</template
        >
      </p>
      <div class="actions">
        <button type="button" class="button quiet" autofocus @click="close">{{ t.cancel }} <kbd>Esc</kbd></button>
        <button type="button" class="button danger" @click="answer(() => remove(target!))">{{ t.remove }}</button>
      </div>
    </ModalDialog>
  </main>
</template>

<style scoped>
/* Wie StartPage.vue; beim Bauen kommt nur der zweite Knopf in deren Kopf. */
.start {
  width: min(660px, calc(100% - 36px));
  margin: clamp(24px, 8vh, 85px) auto;
}

header {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas:
    'logo title action'
    'intro intro intro';
  align-items: center;
  column-gap: 14px;
  row-gap: 12px;
}

.logo {
  grid-area: logo;
  width: 40px;
  height: 40px;
}

h1 {
  grid-area: title;
}

.buttons {
  display: inline-flex;
  grid-area: action;
  gap: 8px;
}

.intro {
  grid-area: intro;
  margin: 0;
  color: var(--muted);
  line-height: 1.5;
}

@media (max-width: 560px) {
  header {
    grid-template-columns: auto minmax(0, 1fr);
    grid-template-areas:
      'logo title'
      'intro intro'
      'action action';
  }
}

.section-head {
  margin: 28px 0 10px;
}

h2 {
  margin: 0;
  font-size: var(--text-base);
}

.state {
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  color: var(--muted);
}

.empty-title {
  margin: 0;
  color: var(--text);
  font-weight: 600;
}

.cards {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.cards :deep(li) {
  position: relative;
  display: grid;
  min-width: 0;
}
</style>
