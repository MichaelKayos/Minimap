<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import RibbonButton from '@src/renderer/src/components/frame/RibbonButton.vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'

import { useStackRank } from './stack-rank'

const { state, load, isOn } = useClickdummy()
const offline = isOn('offline')
const stages = ['Idee', 'Design', 'Refinement', 'Entwicklung', 'Review']
const tabs = ['Übersicht', 'Entwicklung', 'Änderungen', 'Diskussion', 'Review', 'Historie']
const actions = [
  'Idee konkretisieren',
  'Interview fortsetzen',
  'Tickets vorbereiten',
  'Umsetzung planen',
  'Geführt prüfen'
]
let nextPrId = 0
const make = (name: string, area: string, branch: string, number = 0, stage = 0) => ({
  id: ++nextPrId,
  name,
  area,
  branch,
  number,
  stage,
  star: number === 41,
  merged: false,
  proof: 0,
  history: [] as Entry[],
  base: 'main',
  notes: [] as string[],
  jobs: [] as string[],
  note: '',
  author: number === 52 ? 'Kim' : 'Luis'
})
type Entry = { text: string; provider: string; sequence: number }
let sequence = 0
function entry(text: string, provider: string): Entry {
  return { text, provider, sequence: ++sequence }
}
type Pr = ReturnType<typeof make>
const home = 'Rechnungen exportieren'
const csv = make('CSV-Format', home, 'feature/csv', 41, 4)
csv.history.unshift(entry('CSV-Format implementieren', 'Claude Code'))
csv.history.unshift(entry('Sonderzeichen prüfen', 'Codex'))
const prs = ref([
  csv,
  make('Exportvorschau', home, 'feature/vorschau', 0, 1),
  make('Anmeldung per Link', 'Anmeldung vereinfachen', 'login/link', 46, 3),
  make('Import korrigieren', '', 'fix/import', 52, 4)
])
if (load)
  for (let i = 0; i < 12; i++) prs.value.push(make('Exportvariante ' + (i + 1), home, 'export/' + i, 60 + i, i % 5))
const current = ref(prs.value[0]!)
const areas = computed(() => [...new Set(prs.value.map((p) => p.area).filter(Boolean))])
const area = ref(home)
const recent = ref<Record<string, string>>({})
const related = computed(() => prs.value.filter((p) => p.area === area.value))
const page = ref('start')
const tab = ref(0)
const search = ref('')
const filter = ref('Alle')
const grouped = ref(false)
const closed = ref(false)
const drafts = ref<Record<string, string>>({})
const target = ref('pr')
const bases = ref<Record<string, string>>({})
const chat = ref<Entry>()
const reading = ref(false)
const author = ref('Claude Code')
const composer = ref<HTMLTextAreaElement>()
const main = ref<HTMLElement>()
const drawer = ref(false)
const menuButton = ref<HTMLButtonElement>()
const menu = ref<HTMLElement>()
function toggleMenu() {
  drawer.value = !drawer.value
  nextTick(() => {
    if (drawer.value) menu.value?.querySelector('button')?.focus()
    else menuButton.value?.focus()
  })
}
const result = ref<HTMLElement>()
const reviewSteps = ['Abweichung erkannt', 'Werte stimmen überein', 'Nachprüfung akzeptiert', 'PR freigegeben']
const reviewActions = ['Korrektur anfordern', 'Nachprüfung akzeptieren', 'PR freigeben', 'Merge vorbereiten']
const announcement = ref('')
const newOrigin = ref('start')
const lastTab = ref(0)
let listTop = 0
const archived = ref<string[]>([])
const paused = ref<string[]>([])
const tickets = ['Zeichensatz festlegen', 'Export implementieren', 'Export testen']
const selected = ref(tickets.slice(0, 2))
const mode = ref('Automatisch')
const origin = ref('start')

const label = (p: Pr) => (p.number ? '#' + p.number + ' ' : '') + p.name
const status = (p: Pr) => (p.merged ? 'Gemergt' : !p.number ? 'Unveröffentlicht' : stages[p.stage])
const visible = computed(() =>
  prs.value.filter(
    (p) =>
      (closed.value || !p.merged) &&
      [label(p), p.area, p.author].join(' ').toLowerCase().includes(search.value.toLowerCase()) &&
      (filter.value === 'Alle' ||
        (filter.value === 'Meine' && p.author === 'Luis') ||
        (filter.value === 'Review' && p.stage === 4) ||
        (filter.value === 'Favoriten' && p.star) ||
        (filter.value === 'Lokal' && !p.number))
  )
)
const { ranks, rows, editing, moving, marker, feedback, peers, move, step, start, over, drop, finish } = useStackRank(
  () => prs.value,
  () => visible.value,
  () => grouped.value
)
const key = computed(() =>
  page.value === 'neu' ? 'neu' : target.value === 'pr' ? 'pr:' + current.value.branch : target.value + ':' + area.value
)
const base = computed({
  get: () => bases.value[key.value] ?? 'main',
  set: (value) => {
    bases.value[key.value] = value
  }
})
const readOnly = computed(() => current.value.merged || archived.value.includes(current.value.area))
const canSend = computed(
  () =>
    page.value === 'neu' ||
    (!archived.value.includes(area.value) &&
      (target.value !== 'pr' || (!current.value.merged && current.value.area === area.value)))
)
const hold = computed(() =>
  archived.value.includes(current.value.area)
    ? 'Arbeitsstand archiviert'
    : paused.value.includes(current.value.area)
      ? 'Arbeitsstand pausiert'
      : current.value.jobs.length
        ? 'Aufträge laufen bereits'
        : ''
)
const plans = ref<(Entry & { area: string })[]>([])
const historyItems = computed(() =>
  [
    ...related.value.flatMap((pr) => pr.history.map((item) => ({ item, pr }))),
    ...plans.value.filter((item) => item.area === area.value).map((item) => ({ item, pr: undefined }))
  ].sort((a, b) => b.item.sequence - a.item.sequence)
)
function go(to: string) {
  if (page.value === 'liste') listTop = main.value?.scrollTop ?? 0
  drawer.value = false
  editing.value = undefined
  feedback.value = ''
  finish()
  announcement.value = ''
  page.value = to
  nextTick(() => {
    if (!main.value) return
    main.value.scrollTop = to === 'liste' ? listTop : 0
    if (to === 'neu') composer.value?.focus({ preventScroll: true })
    else if (to === 'detail' && tab.value === 4 && result.value) result.value.focus({ preventScroll: true })
    else main.value.focus({ preventScroll: true })
  })
}
function begin() {
  if (page.value !== 'neu') {
    newOrigin.value = page.value
    lastTab.value = tab.value
  }
  go('neu')
}
function read(item: Entry, pr?: Pr) {
  chat.value = item
  reading.value = true
  viewed.value = pr
  go('chat')
}
const viewed = ref<Pr>()
function reset() {
  search.value = ''
  filter.value = 'Alle'
  closed.value = false
}
function changeStage(stage: number) {
  current.value.stage = stage
  if (current.value.proof > 1) current.value.proof = 1
  announcement.value = 'Stufe geändert · ' + stages[stage]
}
function review() {
  const p = current.value
  if (readOnly.value || hold.value || p.stage !== 4) return
  if (p.proof === 3) {
    if (!offline) go('merge')
    return
  }
  p.proof++
  if (p.proof === 1) p.history.unshift(entry('Zeichensatz korrigiert', 'Codex'))
  nextTick(() => result.value?.focus())
}
function choose(p: Pr) {
  current.value = p
  if (p.area) {
    area.value = p.area
    if (!p.merged) recent.value[p.area] = p.branch
  }
  target.value = p.merged ? 'plan' : 'pr'
}
function open(p: Pr) {
  if (page.value !== 'detail') origin.value = page.value === 'liste' ? 'liste' : 'start'
  choose(p)
  tab.value = 0
  go('detail')
}
function enter(a: string) {
  const found =
    prs.value.find((p) => p.area === a && p.branch === recent.value[a] && !p.merged) ??
    prs.value.find((p) => p.area === a && !p.merged) ??
    prs.value.find((p) => p.area === a)
  if (found) choose(found)
  go('start')
}
function send() {
  const text = drafts.value[key.value]?.trim()
  if (!text || !canSend.value) return
  drafts.value[key.value] = ''
  if (page.value === 'neu' || target.value === 'new') {
    const title = text.split(/[.!?]/)[0]?.slice(0, 48) || text.slice(0, 48)
    let name = title
    if (page.value === 'neu' && areas.value.includes(name)) name += ' · ' + (prs.value.length + 1)
    const p = make(title, page.value === 'neu' ? name : area.value, 'feature/pr-' + (prs.value.length + 1))
    p.base = base.value
    delete bases.value[key.value]
    prs.value.push(p)
    choose(prs.value[prs.value.length - 1]!)
  }
  chat.value = entry(text, author.value)
  reading.value = false
  viewed.value = target.value === 'plan' ? undefined : current.value
  if (!viewed.value) plans.value.unshift({ ...chat.value, area: area.value })
  else current.value.history.unshift(chat.value)
  go('chat')
}
function confirmAction() {
  if (offline || readOnly.value) return
  if (page.value === 'merge') {
    if (hold.value || current.value.proof !== 3 || current.value.stage !== 4) return
    current.value.merged = true
    enter(area.value)
    announcement.value =
      'PR zusammengeführt · ' + (target.value === 'pr' ? 'Aktiv · ' + label(current.value) : 'Übergreifende Planung')
  } else {
    current.value.number = Math.max(...prs.value.map((p) => p.number)) + 1
    go('detail')
    announcement.value = 'Draft veröffentlicht'
  }
}
function switchTab(index: number) {
  tab.value = index
  announcement.value = ''
  if (index === 4) nextTick(() => result.value?.focus())
}
function prepare() {
  if (current.value.stage === 4) {
    switchTab(4)
    return
  }
  if (current.value.stage === 3) {
    go('pilot')
    return
  }
  if (!drafts.value[key.value]?.trim())
    drafts.value[key.value] = actions[current.value.stage] + ' · ' + current.value.name
  else announcement.value = 'Dein Entwurf bleibt erhalten'
  composer.value?.focus()
}
function showState(s: string) {
  choose(prs.value[0]!)
  newOrigin.value = 'start'
  tab.value = s === 'review' ? 4 : 0
  go(s === 'review' ? 'detail' : s)
}
watch(state, showState, { immediate: true })
</script>
<template>
  <div class="flow" @keydown.esc="drawer && toggleMenu()">
    <aside ref="menu" id="workspace-menu" :class="{ shown: drawer }" aria-label="Projekt">
      <div class="brand"><AppIcon name="folder" /> Werkstatt</div>
      <RibbonButton icon="plus" name="Neuer Arbeitsstand" open @click="begin" />
      <RibbonButton
        icon="diff"
        name="Pull Requests"
        :aria-current="page === 'liste' ? 'page' : undefined"
        open
        @click="go('liste')"
      />
      <div class="caption">Arbeitsstände</div>
      <button
        v-for="a in areas.filter((x) => !archived.includes(x))"
        :key="a"
        :aria-current="a === area && page === 'start' ? 'page' : undefined"
        @click="enter(a)"
      >
        {{ a }}
      </button>
      <details open>
        <summary>Favorisierte PRs</summary>
        <p v-if="!prs.some((p) => p.star)" class="empty">Keine Favoriten</p>
        <button
          v-for="p in prs.filter((x) => x.star)"
          :key="p.branch"
          :aria-current="page === 'detail' && p === current ? 'page' : undefined"
          @click="open(p)"
        >
          ★ {{ label(p) }}<small>{{ status(p) }}</small>
        </button>
      </details>
      <RibbonButton icon="archive" name="Archiv" open @click="go('archiv')" />
    </aside>
    <main ref="main" tabindex="-1">
      <header>
        <button
          ref="menuButton"
          class="menu"
          aria-label="Projektnavigation"
          aria-controls="workspace-menu"
          :aria-expanded="drawer"
          @click="toggleMenu"
        >
          <AppIcon name="menu" />
        </button>
        <button
          v-if="page === 'detail' && tab === 4 && current.number === 41 && !current.merged"
          class="jump"
          @click="result?.focus()"
        >
          Zum Prüfschritt
        </button>
        <button
          v-if="page === 'detail'"
          class="back"
          @click="origin === 'liste' || !current.area ? go('liste') : go('start')"
        >
          <AppIcon name="back" />{{ origin === 'liste' || !current.area ? 'Pull Requests' : area }}
        </button>
        <span v-else>{{
          page === 'liste'
            ? 'Pull Requests'
            : page === 'neu'
              ? 'Neuer Arbeitsstand'
              : page === 'archiv'
                ? 'Archiv'
                : current.area || 'GitHub'
        }}</span>
        <span class="connection" :class="{ warn: offline }"
          ><AppIcon :name="offline ? 'warning' : 'link'" />{{ offline ? 'GitHub offline' : 'GitHub verbunden' }}</span
        >
      </header>
      <article>
        <template v-if="page === 'start' || page === 'neu'">
          <div class="row heading">
            <h1>{{ page === 'neu' ? 'Neuer Arbeitsstand' : area }}</h1>
            <button
              v-if="page === 'neu'"
              @click="
                tab = lastTab;
                go(newOrigin)
              "
            >
              Abbrechen</button
            ><template v-if="page === 'start'">
              <button v-if="archived.includes(area)" @click="archived = archived.filter((a) => a !== area)">
                Reaktivieren
              </button>
              <template v-else>
                <button
                  @click="paused.includes(area) ? (paused = paused.filter((a) => a !== area)) : paused.push(area)"
                >
                  {{ paused.includes(area) ? 'Fortsetzen' : 'Pausieren' }}
                </button>
                <button @click="go('close')">Abschließen</button>
              </template></template
            >
          </div>
        </template>
        <template v-if="page === 'chat' && chat">
          <button @click="go('start')">← {{ area }}</button>
          <h1>{{ viewed ? label(viewed) : 'Übergreifende Planung' }}</h1>
          <p>{{ chat.provider }} · {{ reading ? 'Historie · Nur lesen' : 'Session gestartet' }}</p>
          <div class="box">{{ chat.text }}</div>
          <p>{{ viewed ? viewed.branch : 'Kein Schreibziel' }}</p>
          <button v-if="viewed" @click="open(viewed)">Zum PR →</button>
        </template>
        <template v-if="page === 'liste'">
          <div class="row">
            <h1>Pull Requests <span class="count">{{ visible.length }}</span></h1>
            <button class="button primary" @click="go('pick')">+ Neuer PR</button>
          </div>
          <div class="row filters">
            <input type="search" aria-label="Suche" v-model="search" placeholder="Titel, Nummer, Arbeitsstand" />
            <select aria-label="Filter" v-model="filter">
              <option v-for="f in ['Alle', 'Meine', 'Review', 'Favoriten', 'Lokal']" :key="f">{{ f }}</option>
            </select>
            <button :aria-pressed="grouped" @click="grouped = !grouped">
              <AppIcon :name="grouped ? 'list' : 'board'" />{{ grouped ? 'Liste' : 'Board' }}
            </button>
            <label><input type="checkbox" v-model="closed" /> Gemergte</label>
          </div>
          <div v-if="rows.length" class="rank-bar">
            <span>Priorität · Rang 1 zuerst</span>
            <span role="status">{{
              feedback ||
              (grouped
                ? 'Innerhalb einer Stufe verschieben'
                : filter !== 'Alle' || search
                  ? 'Ausgeblendete PRs behalten ihren Rang'
                  : '')
            }}</span>
          </div>
          <div
            class="results"
            :class="{ board: grouped }"
            @dragleave="
              (e) => {
                if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) marker = undefined
              }
            "
          >
            <section v-for="(s, i) in grouped ? stages : ['Alle']" :key="s">
              <h2 v-if="grouped">{{ s }}</h2>
              <div
                v-for="p in rows.filter((x) => !grouped || x.stage === i)"
                :key="p.id"
                class="item rank-row"
                :class="{
                  dragging: moving === p.id,
                  before: marker?.id === p.id && !marker.after,
                  after: marker?.id === p.id && marker.after
                }"
                @dragover="over($event, p)"
                @drop="drop($event, p)"
              >
                <button
                  v-if="!p.merged"
                  class="grip"
                  :id="'rank-' + p.id"
                  :aria-label="'Rang ' + ranks.get(p.id) + ' ändern · ' + label(p)"
                  :aria-expanded="editing === p.id"
                  :disabled="peers(p).length < 2"
                  aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
                  :title="
                    peers(p).length < 2
                      ? 'Kein weiterer offener PR in dieser Auswahl'
                      : 'Rang ändern · Ziehen oder Alt + ↑ / ↓'
                  "
                  draggable="true"
                  @dragstart="start($event, p)"
                  @dragend="finish"
                  @click="editing = editing === p.id ? undefined : p.id"
                  @keydown.esc="editing = undefined"
                  @keydown.alt.up.prevent="step(p, -1)"
                  @keydown.alt.down.prevent="step(p, 1)"
                >
                  <AppIcon name="grip" />{{ ranks.get(p.id) }}
                </button>
                <span v-else class="unranked" aria-label="Ohne Rang">–</span>
                <button :aria-label="'Favorit ' + p.name" :aria-pressed="p.star" @click="p.star = !p.star">
                  {{ p.star ? '★' : '☆' }}
                </button>
                <button class="grow" @click="open(p)">
                  {{ label(p) }}<small>{{ p.area || 'Ohne Zuordnung' }} · {{ p.author }}</small></button
                ><span>{{ status(p) }}</span>
                <div v-if="editing === p.id" class="rank-controls" @keydown.esc="editing = undefined">
                  <button :disabled="peers(p)[0] === p" @click="move(p, 0)">An den Anfang</button>
                  <button :disabled="peers(p)[0] === p" @click="step(p, -1)">Höher</button>
                  <button :disabled="peers(p).at(-1) === p" @click="step(p, 1)">Tiefer</button>
                  <button @click="editing = undefined">Fertig</button>
                </div>
              </div>
            </section>
          </div>
          <div v-if="!visible.length" class="row">
            <p role="status">Keine Treffer</p>
            <button @click="reset">Filter zurücksetzen</button>
          </div>
        </template>
        <template v-if="page === 'pick'">
          <h1>Neuer PR</h1>
          <button @click="go('liste')">Abbrechen</button>
          <button @click="begin">+ Neuer Arbeitsstand</button>
          <button
            class="block"
            v-for="a in areas.filter((x) => !archived.includes(x))"
            :key="a"
            @click="
              enter(a);
              target = 'new'
            "
          >
            {{ a }}
          </button>
        </template>
        <template v-if="page === 'detail'">
          <div class="row">
            <h1>{{ label(current) }}</h1>
            <button :aria-pressed="current.star" aria-label="Favorit" @click="current.star = !current.star">
              {{ current.star ? '★' : '☆' }}
            </button>
            <button
              v-if="!current.number && !archived.includes(current.area)"
              :disabled="offline"
              @click="go('publish')"
            >
              Veröffentlichen
            </button>
          </div>
          <div class="row metadata">
            <label v-if="!readOnly && current.area" class="selector"
              >Stufe
              <select
                :value="current.stage"
                aria-label="Stufe"
                @change="changeStage(Number(($event.target as HTMLSelectElement).value))"
              >
                <option v-for="(s, i) in stages" :key="s" :value="i">{{ s }}</option>
              </select></label
            >
            <span v-else>{{ status(current) }}</span>
            <span class="branch"><AppIcon name="branch" />{{ current.branch }} → {{ current.base }}</span
            ><span>{{ current.author }}</span>
            <span v-if="!current.number && !readOnly">Unveröffentlicht</span>
          </div>
          <p v-if="offline && !current.number" class="warn">Veröffentlichen erfordert eine GitHub-Verbindung.</p>
          <nav aria-label="PR-Bereiche">
            <button
              v-for="(t, i) in tabs"
              :key="t"
              :aria-current="tab === i ? 'page' : undefined"
              :class="{ active: tab === i }"
              @click="switchTab(i)"
            >
              {{ t }}
            </button>
          </nav>
          <template v-if="tab === 0">
            <h2>Ziel</h2>
            <p v-if="current.number !== 41">{{ current.history.at(-1)?.text || current.name }}</p>
            <p v-if="current.number === 41">Rechnungen als CSV exportieren und Firmennamen unverändert übernehmen.</p>
            <div class="row" v-if="!current.merged && current.area && !archived.includes(current.area)">
              <button :disabled="current.stage === 3 && !!hold" @click="prepare">{{ actions[current.stage] }}</button>
              <button @click="go('start')">Im Arbeitsstand öffnen</button>
            </div>
            <button
              v-if="!current.area"
              @click="
                current.area = current.name;
                enter(current.area)
              "
            >
              Arbeitsstand aus PR erstellen
            </button>
          </template>
          <template v-if="tab === 1">
            <h2>Aufträge</h2>
            <p v-if="!current.jobs.length">Keine laufenden Aufträge</p>
            <button
              v-if="current.jobs.length && !paused.includes(area)"
              @click="
                current.history.unshift(entry('Aufträge geprüft', 'Autopilot'));
                current.jobs = []
              "
            >
              Prüfung abschließen
            </button>
            <div class="item" v-for="(j, i) in current.jobs" :key="j">
              {{ j }} · {{ paused.includes(area) ? 'Pausiert' : i ? 'Wartet' : 'In Arbeit' }}
            </div>
            <button v-if="current.area && !readOnly && !hold" @click="go('pilot')">Autopilot konfigurieren</button>
          </template>
          <template v-if="tab === 2"
            ><h2>{{ current.branch }}</h2>
            <pre>{{ current.number === 41 ? '+ export.csv   +32  −4' : 'Keine lokalen Änderungen' }}</pre>
          </template>
          <template v-if="tab === 3"
            ><h2>Diskussion</h2>
            <p v-for="(n, i) in current.notes" :key="i">{{ n }}</p>
            <input v-model="current.note" aria-label="Lokale Notiz" placeholder="Lokale Notiz" /><button
              :disabled="!current.note.trim()"
              @click="
                current.notes.push(current.note);
                current.note = ''
              "
            >
              Speichern
            </button></template
          >
          <template v-if="tab === 4">
            <h2 v-if="current.merged">Gemergt</h2>
            <template v-else-if="current.number === 41">
              <div class="review" :class="{ pending: !current.proof }">
                <div class="row">
                  <span>Produktreview · 1 von 1</span>
                  <strong role="status" tabindex="-1" ref="result"
                    ><AppIcon :name="current.proof ? 'check' : 'warning'" />{{ reviewSteps[current.proof] }}</strong
                  >
                </div>
                <h2>Sonderzeichen im Firmennamen</h2>
                <div class="comparison">
                  <div><small>Erwartet</small>Müller &amp; Söhne GmbH</div>
                  <div>
                    <small>CSV · {{ current.proof ? 'Nachprüfung' : 'Erster Export' }}</small>M<mark
                      v-if="!current.proof"
                      >Ã¼</mark
                    ><template v-else>ü</template>ller &amp; Söhne GmbH
                  </div>
                </div>
                <button
                  v-if="!readOnly && current.stage === 4"
                  class="button primary"
                  :disabled="!!hold || (offline && current.proof === 3)"
                  @click="review"
                >
                  {{ reviewActions[current.proof] }}
                </button>
                <p v-if="current.stage !== 4">Prüfung erst in Stufe Review verfügbar.</p>
                <p v-if="offline && current.proof === 3" class="warn">Merge erfordert eine GitHub-Verbindung.</p>
              </div>
            </template>
            <p v-else>Prüfplan ausstehend</p>
          </template>
          <template v-if="tab === 5">
            <h2>Historie</h2>
            <p v-if="!current.history.length">Noch keine Sessions</p>
            <button v-for="h in current.history" :key="h.sequence" class="block" @click="read(h, current)">
              {{ h.text }}<small>{{ h.provider }}</small>
            </button>
          </template>
          <p v-if="hold" class="warn">{{ hold }}</p>
        </template>
        <p v-if="announcement" role="status">{{ announcement }}</p>
        <form
          v-if="
            page === 'neu' ||
            (['start', 'detail'].includes(page) &&
              current.area &&
              !archived.includes(area) &&
              (!current.merged || page === 'start'))
          "
          @submit.prevent="send"
        >
          <textarea
            ref="composer"
            v-model="drafts[key]"
            :placeholder="page === 'neu' ? 'Was möchtest du erreichen?' : 'Was möchtest du als Nächstes tun?'"
            aria-label="Nachricht"
            :rows="page === 'detail' ? 2 : 3"
          />
          <div class="row tools">
            <label v-if="page === 'start'" class="selector"
              >Ziel
              <select
                aria-label="Arbeitskontext"
                :value="target === 'pr' ? current.branch : target"
                @change="
                  (e) => {
                    const v = (e.target as HTMLSelectElement).value
                    const p = related.find((x) => x.branch === v)
                    if (p) choose(p)
                    else target = v
                  }
                "
              >
                <option v-for="p in related.filter((x) => !x.merged)" :key="p.branch" :value="p.branch">
                  {{ label(p) }}
                </option>
                <option value="new">+ Neuen PR erstellen</option>
                <option value="plan">Übergreifend planen</option>
              </select></label
            >
            <span v-if="page === 'detail'" class="branch"><AppIcon name="branch" />{{ current.branch }}</span>
            <label v-if="page === 'neu' || target === 'new'" class="selector"
              >Basis<select aria-label="Basis" v-model="base">
                <option>main</option>
                <option v-for="p in prs" :key="p.branch">{{ p.branch }}</option>
              </select></label
            >
            <label class="selector"
              >Anbieter<select aria-label="Anbieter" v-model="author">
                <option>Claude Code</option>
                <option>Codex</option>
              </select></label
            >
            <button
              class="button submit"
              :class="{ primary: page !== 'detail' || tab !== 4 }"
              :disabled="!canSend || !drafts[key]?.trim()"
            >
              Senden ↑
            </button>
          </div>
        </form>
        <template v-if="page === 'start'">
          <h2>Historie</h2>
          <p v-if="!historyItems.length">Noch keine Sessions</p>
          <button class="block" v-for="{ item, pr } in historyItems" :key="item.sequence" @click="read(item, pr)">
            {{ item.text }}<small>{{ pr ? label(pr) : 'Planung' }} · {{ item.provider }}</small>
          </button>
          <div class="row section">
            <h2>Zugehörige Pull Requests</h2>
            <button
              v-if="!archived.includes(area)"
              class="back"
              @click="
                target = 'new';
                composer?.focus()
              "
            >
              <AppIcon name="plus" /> Neuer PR
            </button>
          </div>
          <div class="item" v-for="p in related" :key="p.branch">
            <button :aria-label="'Favorit ' + p.name" :aria-pressed="p.star" @click="p.star = !p.star">
              {{ p.star ? '★' : '☆' }}</button
            ><button class="grow" @click="open(p)">{{ label(p) }}</button><span>{{ status(p) }}</span>
          </div>
          <h2>Änderungen</h2>
          <p>
            {{
              target === 'pr'
                ? current.branch +
                  (current.number === 41 && !current.merged ? ' · export.csv · +32 −4' : ' · Keine Änderungen')
                : 'Kein Schreibziel'
            }}
          </p>
        </template>
        <template v-if="page === 'pilot'">
          <h1>Autopilot · {{ current.name }}</h1>
          <p>{{ current.branch }} · {{ selected.length }} von {{ tickets.length }} ausgewählt</p>
          <label class="selector"
            >Betriebsart<select v-model="mode" aria-label="Betriebsart">
              <option>Manuell</option>
              <option>Assistiert</option>
              <option>Automatisch</option>
              <option>Bis zum Review</option>
            </select></label
          >
          <label class="block" v-for="t in tickets" :key="t"
            ><input type="checkbox" v-model="selected" :value="t" /> {{ t }}</label
          >
          <p>Darstellung abnehmen · Person erforderlich</p>
          <p v-if="hold" class="warn">{{ hold }}</p>
          <p v-else-if="mode === 'Manuell'">Manueller Start je Ticket</p>
          <button
            class="button primary"
            :disabled="!selected.length || !!hold || mode === 'Manuell' || readOnly"
            @click="
              if (mode === 'Assistiert') {
                current.notes.push('Vorgemerkt · ' + selected.join(', '))
                tab = 3
              } else {
                current.jobs = [...selected]
                current.stage = 3
                tab = 1
              };
              go('detail')
            "
          >
            {{ selected.length }} {{ selected.length === 1 ? 'Ticket' : 'Tickets' }}
            {{ mode === 'Assistiert' ? 'vormerken' : 'übergeben' }}
          </button>
          <button @click="go('detail')">Abbrechen</button>
        </template>
        <template v-if="page === 'publish' || page === 'merge'">
          <h1>{{ page === 'merge' ? 'Merge bestätigen' : 'Auf GitHub veröffentlichen' }}</h1>
          <div class="box">
            {{ current.name }} · {{ current.branch }} → {{ current.base }}
            <p>
              {{
                page === 'merge' ? 'Squash · Ziel ' + current.base + ' · Freigegeben' : 'Draft · Beschreibung und Stufe'
              }}
            </p>
          </div>
          <button class="button primary" :disabled="offline" @click="confirmAction">
            {{ page === 'merge' ? 'Zusammenführen' : 'Draft veröffentlichen' }}
          </button>
          <button @click="go('detail')">Abbrechen</button></template
        >
        <template v-if="page === 'close'">
          <h1>{{ area }} abschließen?</h1>
          <p>
            {{ related.filter((p) => !p.merged).length }} offene PRs ·
            {{ related.flatMap((p) => p.jobs).length }} Aufträge
          </p>
          <button
            :disabled="related.some((p) => p.jobs.length)"
            @click="
              archived.push(area);
              go('archiv')
            "
          >
            Archivieren
          </button>
          <button @click="go('start')">Weiterarbeiten</button></template
        >
        <template v-if="page === 'archiv'"
          ><h1>Archiv</h1>
          <p v-if="!archived.length">Keine abgeschlossenen Arbeitsstände</p>
          <button v-for="a in archived" :key="a" @click="enter(a)">{{ a }}</button></template
        >
      </article>
    </main>
  </div>
</template>
<style scoped>
.flow {
  display: grid;
  grid-template-columns: 230px minmax(0, 1fr);
  height: 100vh;
  background: var(--base);
  color: var(--text);
  font: var(--text-base)/1.5 var(--sans);
  overflow-wrap: anywhere;
}
aside,
main {
  overflow: auto;
  min-width: 0;
}
main:focus {
  outline: none;
}
aside {
  background: var(--sidebar);
  padding: 16px 10px;
  border-right: 1px solid var(--line);
}
.brand,
header,
.row,
.item,
nav,
.branch,
.connection,
.selector,
.review strong,
.back,
.block {
  display: flex;
  align-items: center;
  gap: 8px;
}
.row,
nav,
.block {
  flex-wrap: wrap;
}
.brand {
  font-weight: 600;
  margin: 0 10px 24px;
}
header {
  box-sizing: border-box;
  min-height: 44px;
  padding: 6px 20px;
  justify-content: space-between;
  border-bottom: 1px solid var(--line);
  font-size: 12px;
  color: var(--muted);
}
.connection {
  white-space: nowrap;
  margin-left: auto;
}
article {
  max-width: 920px;
  margin: auto;
  padding: 24px clamp(16px, 4vw, 48px) 90px;
}
h1,
h2,
h3,
p {
  margin: 0;
}
h1 {
  font-size: 29px;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.035em;
  margin-right: auto;
}
h2 {
  font-size: 16px;
  font-weight: 600;
  margin: 24px 0 8px;
}
.section {
  margin: 24px 0 8px;
  justify-content: space-between;
}
.section h2 {
  margin: 0;
}
h3,
.caption,
summary,
.empty {
  font-size: 12px;
  margin: 22px 10px 8px;
  color: var(--muted);
  font-weight: 500;
}
button,
summary,
select {
  cursor: pointer;
}
button:not(.button) {
  color: inherit;
  text-align: left;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  padding: 6px 10px;
  min-height: 34px;
}
button:not(.button):disabled {
  cursor: default;
  color: var(--muted);
}
button:not(.button):hover:enabled {
  background: var(--hover);
}
button:not(.button):is(.back, .block),
aside button:not(.button),
.item button:not(.button),
nav button:not(.button) {
  background: transparent;
  border-color: transparent;
}
aside button:not(.button),
.block {
  width: 100%;
  margin: 2px 0;
}
aside button[aria-current]:not(.button) {
  background: var(--selected);
  color: var(--accent);
  font-weight: 600;
}
aside small {
  display: block;
}
.count {
  font-size: 16px;
  font-weight: 400;
  letter-spacing: normal;
  color: var(--muted);
}
.back {
  font-size: 13px;
  margin: 0 0 10px -8px;
}
.section .back,
header .back {
  margin: 0;
}
header .back:not(.button) {
  padding: 3px 4px;
  min-height: 30px;
}
.filters {
  margin-top: 14px;
}
.filters input[type='search'] {
  flex: 1;
  min-width: 145px;
}
.filters label {
  display: flex;
  align-items: center;
  gap: 6px;
}
.filters button:not(.button) {
  display: flex;
  align-items: center;
  gap: 6px;
}

.block,
.item,
nav {
  border-bottom: 1px solid var(--line);
  padding: 3px 0;
}
button.block:not(.button) {
  border-bottom: 1px solid var(--line);
  border-radius: 0;
  padding: 10px 4px;
  justify-content: space-between;
}
nav {
  margin: 14px 0 20px;
  gap: 3px;
  padding-bottom: 0;
}
nav button:not(.button) {
  font-size: 13px;
  padding: 7px 10px;
  border-radius: var(--radius-s) var(--radius-s) 0 0;
  color: var(--muted);
}
nav button[aria-current]:not(.button) {
  color: var(--accent);
  border-bottom: 2px solid var(--accent);
  font-weight: 600;
}
.grow {
  flex: 1;
  min-width: 90px;
}
.grow small {
  display: block;
}
small,
p,
.item span,
.selector,
.metadata,
.review .row,
.branch {
  color: var(--muted);
  font-size: 13px;
}
p {
  margin: 10px 0;
}
.metadata {
  margin-top: 12px;
  gap: 14px;
}
.branch {
  font-family: var(--mono);
}
.selector,
select,
input {
  min-width: 0;
  max-width: 100%;
}
select {
  color: var(--text);
  min-width: 0;
}
form,
.box {
  border: 1px solid var(--composer-edge);
  padding: 12px;
  background: var(--composer-background);
  border-radius: var(--composer-radius);
  margin: 18px 0;
}
form:focus-within {
  border-color: var(--line-accent);
}
textarea {
  display: block;
  width: 100%;
  resize: vertical;
  border: 0;
  background: transparent;
  padding: 4px 6px;
}
.tools {
  margin-top: 12px;
  gap: 12px;
}
.submit {
  margin-left: auto;
}
.results {
  margin-top: 12px;
}
.board {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(158px, 1fr));
  gap: 14px;
}
.board .item {
  flex-wrap: wrap;
  gap: 0;
}
.board .item span {
  width: 100%;
  padding: 0 0 6px 10px;
}
.board h2 {
  margin-top: 8px;
  font-size: 14px;
}
.review {
  padding: 4px 0 6px;
}
.review .row {
  justify-content: space-between;
}
.review strong {
  color: var(--text);
  font-weight: 600;
}
.warn,
.review.pending strong {
  color: var(--amber);
}
.review h2 {
  margin-top: 18px;
}
.comparison {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  margin: 12px 0 16px;
}
.comparison div {
  padding: 14px 16px;
  font: var(--text-base)/1.5 var(--mono);
}
.comparison div + div {
  border-left: 1px solid var(--line);
}
.comparison small {
  display: block;
  font: 12px/1.5 var(--sans);
  margin-bottom: 5px;
}
mark {
  background: var(--amber-bg-strong);
  color: var(--amber);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.menu {
  display: none;
}
.jump:focus {
  position: absolute;
  background: var(--surface);
  z-index: 2;
}
.jump:not(:focus) {
  position: absolute;
  clip-path: inset(100%);
  height: 1px;
  width: 1px;
  overflow: hidden;
}
pre {
  white-space: pre-wrap;
}
@media (max-width: 980px) {
  .flow {
    grid-template-columns: 200px minmax(0, 1fr);
  }
  aside {
    padding: 14px 6px;
  }
  article {
    padding: 18px 14px 76px;
  }
  nav button:not(.button) {
    padding: 6px;
  }
  .tools {
    gap: 9px;
  }
}
@media (max-width: 840px) {
  .heading h1 {
    flex-basis: 100%;
  }
  h1 {
    font-size: 16px;
    letter-spacing: normal;
  }

  nav {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0;
  }
  nav button:not(.button) {
    text-align: center;
  }
}
@media (max-width: 680px) {
  .flow {
    display: flex;
    flex-direction: column;
  }
  aside {
    display: none;
  }
  aside.shown {
    display: block;
    flex: none;
    max-height: 44vh;
    border-bottom: 1px solid var(--line);
  }
  .menu {
    display: flex;
    align-items: center;
  }
  main {
    flex: 1;
    min-height: 0;
  }
  .filters input[type='search'] {
    flex-basis: 100%;
  }
  header {
    padding: 6px 12px;
  }

  .metadata {
    gap: 8px;
  }
  .comparison {
    display: block;
  }
  .comparison div {
    padding: 10px 12px;
  }
  .comparison div + div {
    border: 0;
    border-top: 1px solid var(--line);
  }
  .item {
    flex-wrap: wrap;
    gap: 2px;
  }
  .tools .selector:first-child,
  .tools .branch {
    width: 100%;
  }
  .tools .selector:first-child select {
    flex: 1;
  }
  .item .grow {
    min-width: 80px;
  }
  .item button:not(.button) {
    padding: 5px;
  }
  .block small {
    display: block;
  }
}
@media (pointer: coarse) {
  button:not(.button),
  button.button,
  select {
    min-height: 44px;
  }
}

.rank-bar,
.rank-controls {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--muted);
}
.rank-bar {
  margin-top: 16px;
  justify-content: space-between;
}
.rank-bar + .results {
  margin-top: 4px;
  border-top: 1px solid var(--line);
}
.rank-row {
  position: relative;
  flex-wrap: wrap;
  gap: 3px;
}
.rank-row .grip:not(.button),
.unranked {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  box-sizing: border-box;
  width: 54px;
  padding: 4px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.grip:enabled {
  cursor: grab;
}
.grip :deep(svg) {
  pointer-events: none;
}
.grip:enabled:hover,
.grip[aria-expanded='true'] {
  color: var(--text);
  background: var(--hover);
}
.rank-row.dragging {
  opacity: 0.55;
}
.rank-row.before::before,
.rank-row.after::after {
  content: '';
  position: absolute;
  inset-inline: 0;
  height: 2px;
  background: var(--accent);
  pointer-events: none;
}
.rank-row.before::before {
  top: -1px;
}
.rank-row.after::after {
  bottom: -1px;
}
.rank-controls {
  width: 100%;
  padding: 4px 0;
}
.rank-controls button:not(.button) {
  border-color: var(--line);
}
.board .rank-row .grow {
  min-width: 100%;
}
.board .item .unranked {
  width: 54px;
}
@media (max-width: 480px) {
  .rank-row > .grow {
    flex-basis: calc(100% - 104px);
  }
  .rank-row > span:last-of-type:not(.unranked) {
    margin-left: 96px;
    font-size: 12px;
  }
  .board .rank-row > span:last-of-type:not(.unranked) {
    margin-left: 0;
  }
}
</style>
