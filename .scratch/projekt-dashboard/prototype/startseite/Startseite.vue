<script setup lang="ts">
import { computed, ref, watch, nextTick } from 'vue'
import {
  ArrowUp,
  ChevronDown,
  ChevronRight,
  FolderOpen,
  GitBranch,
  PanelsTopLeft,
  Columns3,
  Files,
  Inbox,
  Layers,
  MessagesSquare,
  CheckCheck,
  History,
  X,
  CircleCheck,
  FolderPlus,
  FileText,
  GitFork,
  Lightbulb,
  Plus,
  CornerDownLeft
} from '@lucide/vue'
import { useClickdummy } from '@clickdummy/kit'
import BrandLogo from '@src/renderer/src/components/frame/BrandLogo.vue'
import NativeProviderMark from '@src/renderer/src/components/sessions/NativeProviderMark.vue'
import { projects, sessions, tickets, changes, preview } from './daten'

const kit = useClickdummy()
const { state } = kit
const project = computed(() => projects.find((p) => p.id === state.value))
const active = computed(() => state.value === 'start')
const unknown = kit.isOn('unbekannt')
const provider = ref('Claude')
const targets = ref<Record<string, string>>({})
const worktree = computed({
  get: () => targets.value[state.value] ?? 'Hauptordner',
  set: (value) => {
    targets.value[state.value] = value
  }
})
const drafts = ref<Record<string, string>>({})
const draft = computed({
  get: () => drafts.value[state.value] ?? '',
  set: (value) => {
    drafts.value[state.value] = value
  }
})
const seen = ref<string[]>([])
const editor = ref<HTMLTextAreaElement>()
const modal = ref<HTMLDialogElement>()
const title = ref('')
const lines = ref<string[]>([])
const picker = ref(false)
const created = ref<((typeof sessions)[number] & { project: string })[]>([])
const mine = computed(() => created.value.filter((s) => s.project === state.value))
const list = computed(() => [
  ...(active.value ? sessions.filter((s) => s.color === 'needs-you') : []),
  ...mine.value,
  ...(active.value ? sessions.filter((s) => s.color !== 'needs-you') : [])
])
function summary(id: string) {
  const running =
    created.value.filter((s) => s.project === id).length +
    (id === 'start' ? sessions.filter((s) => s.color === 'running').length : 0)
  const status = unknown
    ? 'Status unbekannt'
    : (id === 'start' ? '1 braucht dich · ' : '') + (running === 1 ? '1 läuft' : running + ' laufen')
  if (id === 'neu') return status + ' · Kein Board'
  if (id === 'ruhig') return status + ' · 8 von 8 erledigt'
  return status + ' · ' + tickets.length + ' zur Prüfung · 18 von ' + (18 + tickets.length + 4) + ' erledigt'
}
const workspace = computed(() => list.value.slice(0, 2).map((s) => s.title))
const board = computed(() => (active.value ? tickets.map((t) => t.join(' · ')) : []))
const links = computed(() => [
  { icon: PanelsTopLeft, label: 'Workspace', items: workspace.value },
  { icon: MessagesSquare, label: 'Sessions', items: list.value.map((s) => s.title) },
  { icon: Columns3, label: 'Board', items: board.value },
  {
    icon: Files,
    label: 'Dateien',
    items: project.value?.branch ? [...project.value.files, 'README.md', 'package.json'] : []
  },
  { icon: GitFork, label: 'Worktrees', items: active.value ? ['Hauptordner', 'fix/sidebar'] : [] },
  { icon: Inbox, label: 'Inbox', items: active.value ? ['Welche Projekte sollen beim Start sichtbar sein?'] : [] },
  { icon: Lightbulb, label: 'Studio', items: active.value ? ['Idee · Projektvorlagen'] : [] }
])
const detail = ref<(index: number) => void>()
function openArea(name: string, items: string[]) {
  show(name, items)
  if (['Sessions', 'Alle Sessions', 'Workspace'].includes(name)) detail.value = (i) => openSession(list.value[i]!)
  if (name.startsWith('Board'))
    detail.value = (i) => show('Board · ' + tickets[i]![0], [tickets[i]![1]!, 'Spalte · Verify'])
}
function show(name: string, items: string[], choose = false) {
  detail.value = undefined
  title.value = name
  lines.value = items
  picker.value = choose
  if (!modal.value?.open) modal.value?.showModal()
  else modal.value.scrollTop = 0
}
function chooseProject() {
  show('Projekt wählen', [], true)
}
function selectProject(id: string) {
  modal.value?.close()
  if (!project.value && draft.value.trim()) {
    drafts.value[id] = [drafts.value[id], draft.value].filter(Boolean).join('\n')
    draft.value = ''
  }
  state.value = id
  editor.value?.focus()
}
watch(state, () => {
  modal.value?.close()
})
function openSession(s: (typeof sessions)[number]) {
  show(s.title, [unknown ? 'Status unbekannt' : s.status, s.text])
}
function start() {
  if (!draft.value.trim() || modal.value?.open) return
  if (!project.value) return chooseProject()
  const text = draft.value.trim()
  const target = [project.value.name, worktree.value, provider.value, 'Nativ'].join(' · ')
  created.value.unshift({
    project: state.value,
    title: text.slice(0, 64),
    text: target + '\n' + text,
    status: 'Läuft',
    color: 'running',
    time: 'Jetzt'
  })
  draft.value = ''
  show('Session gestartet', [target, text])
}
function key(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.isComposing && (event.ctrlKey || event.metaKey)) {
    event.preventDefault()
    if (!event.repeat) start()
  }
}
function suggest(text: string) {
  draft.value += (draft.value ? '\n' : '') + text
  nextTick(() => editor.value?.focus())
}
const shortcut = kit.host === 'darwin' ? '⌘' : 'Strg'
</script>

<template>
  <div class="home">
    <header>
      <BrandLogo class="logo" /> Minimap <span>/</span> Startseite
      <button class="push" @click="chooseProject"><Layers /> Projekte <ChevronDown /></button>
    </header>
    <main>
      <h1>Woran möchtest du arbeiten?</h1>
      <form @submit.prevent="start">
        <textarea
          ref="editor"
          autofocus
          v-model="draft"
          aria-label="Auftrag für neue Session"
          placeholder="Beschreibe deine Aufgabe …"
          @keydown="key"
        />
        <div class="tools">
          <button type="button" class="folder" @click="chooseProject">
            <FolderOpen />{{ project?.name ?? 'Projekt wählen' }}<ChevronDown />
          </button>
          <label v-if="active"
            ><GitBranch />{{ worktree }}<ChevronDown /><select aria-label="Arbeitsordner" v-model="worktree">
              <option>Hauptordner</option>
              <option>fix/sidebar</option>
            </select></label
          >
          <label
            ><NativeProviderMark :provider="provider.toLowerCase()" />{{ provider }} · Nativ<ChevronDown /><select
              aria-label="Anbieter"
              v-model="provider"
            >
              <option>Claude</option>
              <option>Codex</option>
            </select></label
          >
          <button
            class="send push"
            :disabled="!draft.trim()"
            :title="shortcut + ' + Enter'"
            aria-label="Session starten"
          >
            <ArrowUp /> Session starten <kbd>{{ shortcut }} <CornerDownLeft /></kbd>
          </button>
        </div>
      </form>
      <template v-if="project">
        <nav aria-label="Projektbereiche">
          <button v-for="link in links" :key="link.label" @click="openArea(link.label, link.items)">
            <component :is="link.icon" />{{ link.label }}
          </button>
        </nav>
        <div class="summary">
          <h2>{{ project.name }}</h2>
          <button
            v-if="project.branch"
            @click="
              show('Git · ' + project.branch, project.files.length ? project.files : ['Arbeitsverzeichnis sauber'])
            "
          >
            <GitBranch />{{ project.branch }} ·
            {{ project.files.length ? project.files.length + ' Dateien geändert' : 'Sauber' }}
          </button>
          <button v-if="active" class="push" @click="openArea('Workspace', workspace)">
            Workspace fortsetzen <ChevronRight />
          </button>
        </div>
        <div class="columns">
          <section v-if="list.length || unknown">
            <h3>
              <MessagesSquare /> Sessions <small>{{ list.length }}</small
              ><button
                class="push"
                @click="
                  openArea(
                    'Alle Sessions',
                    list.map((s) => s.title)
                  )
                "
              >
                Alle Sessions <ChevronRight />
              </button>
            </h3>
            <p v-if="unknown" role="status">Status unbekannt · seit 14 Min.</p>
            <button v-for="(s, i) in list.slice(0, 3)" :key="i" class="row" @click="openSession(s)">
              <span class="session" :class="unknown ? '' : 'status-' + s.color"
                ><i class="status-dot" />{{ unknown ? 'Unbekannt' : s.status }}</span
              >
              <b>{{ s.title }}</b><small>{{ s.time }}</small>
            </button>
          </section>
          <section v-if="active">
            <h3>
              <CheckCheck /> Zur Prüfung <small>{{ tickets.length }}</small
              ><button class="push" @click="openArea('Board · Zur Prüfung', board)">
                Alle anzeigen <ChevronRight />
              </button>
            </h3>
            <button
              class="row"
              v-for="[area, name] in tickets.slice(0, 3)"
              :key="area"
              @click="show('Board · ' + area, [name!, 'Spalte · Verify'])"
            >
              <b>{{ name }}</b><small>{{ area }}</small>
            </button>
          </section>
        </div>
        <section v-if="active && !kit.isOn('erstbesuch') && !seen.includes(state)" class="timeline">
          <h3>
            <History /> Seit deinem Besuch <span>gestern, 18:40</span>
            <button class="push" @click="seen.push(state)"><CircleCheck />Alles gesehen</button>
          </h3>
          <button v-for="[time, name, area] in changes" :key="time" class="row" @click="show(area!, [name!])">
            <small>{{ time }}</small><b>{{ name }}</b><small>{{ area }}</small>
          </button>
        </section>
        <section v-if="!active" class="empty">
          <h3>{{ project.branch ? 'Keine offenen Prüfungen' : 'Erste Schritte' }}</h3>
          <button @click="suggest('Gib mir einen Überblick über dieses Projekt.')">
            <FileText /> Projekt erkunden
          </button>
          <button @click="suggest('Plane die ersten Aufgaben für dieses Projekt.')"><Plus /> Aufgaben planen</button>
        </section>
        <section v-if="kit.isOn('ausblick')" class="timeline">
          <h3>Ausblick · offene PRs</h3>
          <button v-for="[name, pr, info] in preview" :key="pr" @click="show(name!, [pr + ' · Entwurf', info!])">
            {{ name }} {{ pr }}
          </button>
        </section>
      </template>
      <section v-else class="empty">
        <h3>Wo möchtest du starten?</h3>
        <button v-for="p in projects" :key="p.id" @click="selectProject(p.id)"><FolderOpen />{{ p.name }}</button>
      </section>
    </main>
    <dialog ref="modal" aria-labelledby="detail">
      <h3 id="detail">
        {{ title }}<button class="push" aria-label="Schließen" @click="modal?.close()"><X /></button>
      </h3>
      <template v-if="picker">
        <button class="row" v-for="p in projects" :key="p.id" @click="selectProject(p.id)">
          <FolderOpen />{{ p.name }}<small>{{ summary(p.id) }}</small>
        </button>
        <button class="row" @click="selectProject('neu')">
          <FolderPlus />Ordner öffnen … <small>Beispiel · Spielwiese</small>
        </button>
      </template>
      <template v-else>
        <template v-for="(line, index) in lines" :key="index">
          <button v-if="detail" class="row" @click="detail(index)">{{ line }}<ChevronRight /></button>
          <p v-else>{{ line }}</p>
        </template>
        <p v-if="!lines.length">Noch keine Einträge in {{ project?.name }}.</p>
      </template>
      <footer>
        Vorschau · {{ project?.name }} <button class="push" @click="modal?.close()">Zurück zur Startseite</button>
      </footer>
    </dialog>
  </div>
</template>

<style scoped src="./start.css"></style>
