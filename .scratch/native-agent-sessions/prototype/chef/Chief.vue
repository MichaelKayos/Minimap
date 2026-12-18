<script setup lang="ts">
import { computed, ref, watch, nextTick, useTemplateRef, onUnmounted } from 'vue'
import {
  AtSign,
  ArrowUp,
  Users,
  GitBranch,
  MessageSquare,
  Plus,
  ChevronDown,
  X,
  PanelLeft,
  RotateCcw,
  ShieldCheck,
  FolderOpen,
  CornerDownRight,
  Check,
  ArrowUpRight,
  Waypoints,
  Search,
  ChevronRight
} from '@lucide/vue'
import { useClickdummy } from '@clickdummy/kit'
import NativePopover from '@src/renderer/src/components/sessions/NativePopover.vue'
import DefaultAgentChoice from '@src/renderer/src/components/sessions/DefaultAgentChoice.vue'
import type { DefaultAgent } from '@src/shared/agent-inbox/profile-presets'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { examples, recruit, type Job, type Target, type Voice } from './model'
const bench = useClickdummy()
const messages = useMessages()
const preset = ref<DefaultAgent | ''>('')
function selectAgent(key: DefaultAgent | '') {
  const rename = !role.value.trim() || role.value === suggested.value
  preset.value = key
  suggested.value = key ? (messages.value.inboxProfile.presets[key][0] ?? '') : ''
  if (exists(suggested.value)) {
    let n = 2
    while (exists(suggested.value + ' ' + n)) n++
    suggested.value += ' ' + n
  }
  if (rename) role.value = suggested.value
}
const sessions = ref(examples(bench.load))
const selected = ref<Target[]>([])
const jobs = ref<Job[]>([])
const input = useTemplateRef('input')
const search = useTemplateRef('search')
const feed = useTemplateRef('feed')
const draft = ref('')
const query = ref('')
const index = ref(0)
const menu = ref<'actions' | 'targets' | ''>('')
const council = ref(false)
const modal = useTemplateRef('modal')
const dialog = ref<'new' | 'grant' | 'view' | 'review'>('new')
const viewed = ref<Target>()
const role = ref('QA')
const suggested = ref('')
const parked = ref<{ text: string; targets: Target[]; group: boolean }>()
const occupied = computed(() => !!draft.value || !!selected.value.length || council.value)
function restoreDraft() {
  const original = parked.value
  if (!original) return
  draft.value = original.text
  selected.value = original.targets
  council.value = original.group
  parked.value = undefined
  focus()
}
const provider = ref('Claude Sonnet')
const folder = ref('Minimap')
const grant = ref(false)
const budget = ref(10)
const starts = ref(3)
const narrow = ref(window.innerWidth < 760)
const sidebar = ref(!narrow.value)
const layout = window.matchMedia('(max-width: 759px)')
function resize() {
  narrow.value = layout.matches
  sidebar.value = !layout.matches
}
layout.addEventListener('change', resize)
onUnmounted(() => layout.removeEventListener('change', resize))
watch(index, () => document.querySelector('.results .highlight')?.scrollIntoView({ block: 'nearest' }), {
  flush: 'post'
})
const matches = computed(() => sessions.value.filter((s) => s.name.toLowerCase().includes(query.value.toLowerCase())))
const isCouncil = computed(() => council.value || selected.value.length > 1)
const fresh = computed(() => selected.value.filter((t) => t.fresh).length)
const action = computed(() =>
  isCouncil.value
    ? 'Council einberufen'
    : fresh.value
      ? 'Session starten'
      : selected.value.length
        ? 'Direkt senden'
        : 'Senden'
)
const valid = computed(() => draft.value.trim() && (!isCouncil.value || selected.value.length >= 2))
const migration = ref(true)
const timers = new Set<number>()
function later(fn: () => void, delay: number) {
  const timer = window.setTimeout(() => {
    timers.delete(timer)
    fn()
  }, delay)
  timers.add(timer)
}
onUnmounted(() => timers.forEach((t) => clearTimeout(t)))
function scroll() {
  void nextTick(() => {
    if (feed.value) feed.value.scrollTop = feed.value.scrollHeight
  })
}
function focus() {
  menu.value = ''
  void nextTick(() => input.value?.focus())
}
function show(mode: typeof dialog.value) {
  menu.value = ''
  dialog.value = mode
  void nextTick(() => modal.value?.showModal())
}
function close() {
  modal.value?.close()
  focus()
}
function view(t: Target) {
  viewed.value = t
  show('view')
}
function related(t: Target) {
  return jobs.value.filter((j) => j.voices.some((v) => v.target.name === t.name))
}
function active(t: Target) {
  return (
    (t.name === 'Migration' && migration.value) ||
    jobs.value.some((j) => j.voices.some((v) => v.target.name === t.name && pending(v)))
  )
}
function openNew() {
  preset.value = ''
  role.value = ['QA', 'Security', 'Backend', 'Design'].find((n) => !exists(n)) ?? ''
  suggested.value = role.value
  show('new')
}
function exists(n: string) {
  if (n.trim().toLowerCase() === 'chief of staff') return true
  return [...sessions.value, ...selected.value].some((t) => t.name.toLowerCase() === n.trim().toLowerCase())
}
function add() {
  if (!role.value.trim() || exists(role.value)) return
  const target = recruit(role.value, provider.value, folder.value, preset.value)
  if (preset.value) target.roleTitle = messages.value.inboxProfile.presets[preset.value][0] ?? ''
  selected.value.push(target)
  close()
}
function picker(group = false) {
  if (group) council.value = true
  query.value = ''
  index.value = 0
  menu.value = 'targets'
  void nextTick(() => search.value?.focus())
}
function remove(t: Target) {
  selected.value = selected.value.filter((x) => x.name !== t.name)
}
function toggle(t: Target) {
  if (selected.value.some((x) => x.name === t.name)) remove(t)
  else selected.value.push(t)
  if (!council.value) focus()
}
function typed() {
  const el = input.value
  if (!el) return
  const at = el.selectionStart
  if (/(^|\s)@$/.test(el.value.slice(0, at))) {
    draft.value = el.value.slice(0, at - 1) + el.value.slice(at)
    picker()
  }
}
function choose() {
  const target = matches.value[index.value]
  if (target) toggle(target)
}
function resetDraft() {
  selected.value = []
  council.value = false
  draft.value = ''
  menu.value = ''
}
function example(mode: string) {
  modal.value?.close()
  resetDraft()
  if (mode === 'orchestrator') {
    draft.value = 'Koordiniere die Release-Prüfung. Welche Arbeitspakete sind noch offen?'
    openNew()
    selectAgent('orchestrator')
    return
  }
  if (mode === 'direkt') {
    selected.value = [sessions.value[0]!]
    draft.value = 'Wie weit ist der Rollback-Test für Freitag?'
  }
  if (mode === 'neu') {
    draft.value = 'Prüfe den Checkout vor dem Release und melde die größten Risiken.'
    openNew()
    return
  }
  if (mode === 'council') {
    council.value = true
    selected.value = sessions.value.slice(0, 2)
    draft.value = 'Können wir am Freitag veröffentlichen? Was spricht dafür und was dagegen?'
  }
  if (mode === 'autonom') {
    draft.value = 'Berufe ein Council mit Migration und QA ein. Können wir am Freitag veröffentlichen?'
    show('grant')
    return
  }
  if (mode !== 'start') focus()
}
watch(bench.state, example, { immediate: true })
function pending(v: Voice) {
  return ['Wartet', 'Läuft'].includes(v.status)
}
function completed(j: Job) {
  return j.voices.filter((v) => v.status === 'Beantwortet')
}
function synthesize(j: Job) {
  if (j.summary) (j.previous ??= []).push(j.summary)
  const votes = completed(j).map((v) => v.target.name)
  j.included = votes.length
  const missing = j.voices.filter((v) => v.status !== 'Beantwortet').map((v) => v.target.name)
  j.summary =
    (votes.includes('Migration')
      ? 'Migration meldet einen offenen Rollback-Test. Bis der Rückweg geprüft ist, würde ich die Freigabe zurückstellen. '
      : 'Für einen gestaffelten Start spricht die begrenzte Reichweite. Vor einer Freigabe sollten wir den Rückweg prüfen. ') +
    (votes.includes('Frontend') ? 'Frontend kann den Checkout per Feature-Flag abschalten. ' : '') +
    (votes.includes('QA') ? 'QA bestätigt die Smoke-Tests. ' : '') +
    'Grundlage: ' +
    votes.join(', ') +
    '.' +
    (missing.length ? ' Noch nicht berücksichtigt: ' + missing.join(', ') + '.' : '')
  scroll()
}
const queue: Voice[] = []
function run() {
  for (const v of queue) {
    if (v.status !== 'Wartet') continue
    if (queue.filter((x) => x.status === 'Läuft').length >= 2) return
    if (queue.some((x) => x.status === 'Läuft' && x.target.name === v.target.name)) continue
    if (migration.value && v.target.name === 'Migration') continue
    v.status = 'Läuft'
    later(() => {
      if (v.status !== 'Läuft') return
      v.status = bench.isOn('ausfall') && !v.retried && v.target.name === 'Migration' ? 'Fehlgeschlagen' : 'Beantwortet'
      for (const j of jobs.value) {
        if (j.automatic && grant.value && !j.summary && !j.voices.some(pending) && completed(j).length) synthesize(j)
      }
      run()
      scroll()
    }, 2200)
  }
}
function submit() {
  if (!valid.value) return
  if (selected.value.length) {
    show('review')
    return
  }
  if (/council|delegier|frag.*migration|starte.*qa/i.test(draft.value)) {
    const group = /council/i.test(draft.value) || (/migration/i.test(draft.value) && /qa/i.test(draft.value))
    const qa = sessions.value.find((t) => t.name.toLowerCase() === 'qa') ?? recruit('QA', 'Claude Sonnet', 'Minimap')
    const migrationTarget = sessions.value[0]!
    const recipients = group ? [migrationTarget, qa] : [/migration/i.test(draft.value) ? migrationTarget : qa]
    if (!grant.value || budget.value < recipients.length + 1 || (recipients.some((t) => t.fresh) && !starts.value)) {
      show('grant')
      return
    }
    selected.value = recipients
    council.value = group
    dispatch(true)
    return
  }
  dispatch(false)
}
function dispatch(agent: boolean) {
  const job: Job = {
    question: draft.value.trim(),
    voices: selected.value.map((t) => ({ target: { ...t }, status: 'Wartet' })),
    agent,
    summary: '',
    council: isCouncil.value,
    automatic: agent
  }
  if (agent) {
    budget.value -= job.voices.length + 1
    starts.value -= fresh.value
  }
  for (const t of selected.value) if (t.fresh) sessions.value.push({ ...t, fresh: false })
  jobs.value.push(job)
  const current = jobs.value.at(-1)!
  queue.push(...current.voices)
  if (migration.value && current.voices.some((v) => v.target.name === 'Migration'))
    later(() => {
      migration.value = false
      run()
    }, 3600)
  if (!current.voices.length)
    current.summary =
      'Für die Freigabe brauche ich den Stand der Migration und eine unabhängige Prüfung. Du kannst unten direkt nachfragen oder ein Council einberufen.'
  resetDraft()
  close()
  restoreDraft()
  run()
  scroll()
}
function permit() {
  if (grant.value) {
    grant.value = false
    for (const j of jobs.value)
      if (j.agent) {
        j.automatic = false
        for (const v of j.voices) if (v.status === 'Wartet') v.status = 'Zurückgezogen'
      }
  } else {
    grant.value = true
    budget.value = 10
    starts.value = 3
  }
  close()
}
function reply(t: Target) {
  if (parked.value) return
  if (occupied.value) {
    parked.value = { text: draft.value, targets: selected.value, group: council.value }
    draft.value = ''
  }
  if (narrow.value) sidebar.value = false
  selected.value = [{ ...t, fresh: false }]
  council.value = false
  close()
}
function reset() {
  location.reload()
}
</script>
<template>
  <div class="desk" @keydown.esc="focus" @click="menu = ''">
    <aside v-if="sidebar">
      <header>
        <FolderOpen /> Minimap
        <button class="push" aria-label="Seitenleiste schließen" @click="sidebar = false"><PanelLeft /></button>
      </header>
      <section>
        <small>Sessions · {{ sessions.length + 1 }}</small>
        <button
          class="row current"
          @click="
            sidebar = !narrow;
            focus()
          "
        >
          <Waypoints /><span>Chief of Staff<small>Koordination</small></span>
        </button>
        <button v-for="s in sessions" :key="s.name" class="row" @click="view(s)">
          <MessageSquare /><span
            >{{ s.name
            }}<small
              ><i :class="{ running: active(s) }" />{{ active(s) ? 'Läuft' : 'Frei' }} · {{ s.folder }}</small
            ></span
          >
        </button>
      </section>
      <button class="restart" @click="reset"><RotateCcw /> Neu starten</button>
    </aside>
    <main class="native-chat">
      <header>
        <button v-if="!sidebar" aria-label="Sessions zeigen" @click="sidebar = true"><PanelLeft /></button
        ><Waypoints /> Chief of Staff <small>· Claude Sonnet</small><span class="push demo">Simulation</span>
      </header>
      <div ref="feed" class="feed">
        <article>
          <small class="date"><GitBranch /> Release · Freitag</small>
          <p class="mine">Können wir am Freitag veröffentlichen? Ich möchte vor der Freigabe die Risiken kennen.</p>
          <strong><Waypoints /> Chief of Staff</strong>
          <p>Der Checkout ist bereit. Die Migration läuft noch, und für den Rückweg fehlt uns ein Test.</p>
          <p>
            Wir können direkt bei <button class="link" @click="view(sessions[0]!)">Migration</button> nachfragen, eine
            unabhängige Prüfung starten oder die Einschätzungen im Council vergleichen.
          </p>
          <div v-for="(j, n) in jobs" :key="n" class="job">
            <p class="mine">{{ j.question }}</p>
            <strong v-if="j.voices.length"
              ><Users v-if="j.council" /><CornerDownRight v-else />{{ j.agent ? 'Chief of Staff · ' : 'Du · '
              }}{{ j.council ? 'Council' : j.voices[0]?.target.fresh ? 'Subsession gestartet' : 'Direktnachricht' }}
              <small v-if="j.council">{{ completed(j).length }} von {{ j.voices.length }} Antworten</small></strong
            >
            <section v-for="v in j.voices" :key="v.target.name" class="voice">
              <div class="line">
                <button class="link" @click="view(v.target)">{{ v.target.name }}<ArrowUpRight /></button
                ><small role="status"
                  ><i
                    :class="{ running: pending(v), off: v.status === 'Fehlgeschlagen' || v.status === 'Zurückgezogen' }"
                  />{{ v.status }}</small
                >
                <button
                  v-if="v.status === 'Wartet'"
                  class="push"
                  @click="
                    v.status = 'Zurückgezogen';
                    run()
                  "
                >
                  Zurückziehen
                </button>
                <button v-if="v.status === 'Beantwortet' && !parked" class="push" @click="reply(v.target)">
                  Antworten
                </button>
                <button
                  v-if="v.status === 'Fehlgeschlagen'"
                  class="push link"
                  @click="
                    v.retried = true;
                    v.status = 'Wartet';
                    run()
                  "
                >
                  Erneut anfragen
                </button>
              </div>
              <p v-if="v.status === 'Beantwortet'">{{ v.target.answer }}</p>
              <small v-if="v.status === 'Fehlgeschlagen'"
                >Keine Verbindung. Die anderen Antworten bleiben erhalten.</small
              >
              <small v-if="v.status === 'Wartet'">Zustellung nach dem laufenden Auftrag</small>
            </section>
            <button v-if="j.council && !j.summary && completed(j).length" class="button" @click="synthesize(j)">
              Jetzt zusammenführen
            </button>
            <section v-if="j.summary" class="recommendation">
              <strong
                ><Waypoints /> Chief of Staff
                <template v-if="j.council"
                  >· {{ j.included === j.voices.length ? 'Empfehlung' : 'Zwischenstand' }}
                  <small>{{ j.included }} von {{ j.voices.length }} Stimmen berücksichtigt</small>
                </template>
              </strong>
              <p>{{ j.summary }}</p>
              <div v-if="j.council && completed(j).length > (j.included ?? 0)" class="line update">
                <span role="status">Neue Antworten verfügbar</span>
                <button class="button" @click="synthesize(j)">Empfehlung aktualisieren</button>
              </div>
              <details v-if="j.previous?.length">
                <summary>Frühere Zwischenstände ({{ j.previous.length }})</summary>
                <p v-for="(entry, i) in j.previous" :key="i">{{ entry }}</p>
              </details>
            </section>
          </div>
        </article>
      </div>
      <footer>
        <div class="suggest" v-if="!occupied && !parked">
          <small>Beispiele</small>
          <button @click.stop="example('direkt')"><AtSign />Direktnachricht</button>
          <button @click.stop="example('neu')"><GitBranch />Subsession starten</button>
          <button @click.stop="example('council')"><Users />Council einberufen</button>
        </div>
        <form @submit.prevent="submit" @click.stop>
          <div class="line parked" v-if="parked">
            <small role="status">Entwurf gesichert · Nach dem Antworten wieder verfügbar</small>
            <button type="button" class="push" @click="restoreDraft">Antwort verwerfen</button>
          </div>
          <NativePopover v-if="menu" class="popup" :width="350" @dismiss="focus">
            <template v-if="menu === 'actions'">
              <button type="button" @click="picker()"><AtSign /> Nachricht senden <ChevronRight class="push" /></button>
              <button type="button" @click="openNew"><GitBranch /> Neue Subsession starten</button>
              <button type="button" @click="picker(true)"><Users /> Council einberufen</button>
            </template>
            <template v-else>
              <div class="line">
                <Search /><input
                  ref="search"
                  v-model="query"
                  placeholder="Session suchen"
                  aria-label="Session suchen"
                  role="combobox"
                  aria-expanded="true"
                  aria-controls="targets"
                  :aria-activedescendant="matches[index] ? 'target-' + index : undefined"
                  @input="index = 0"
                  @keydown.down.prevent="index = Math.min(matches.length - 1, index + 1)"
                  @keydown.up.prevent="index = Math.max(0, index - 1)"
                  @keydown.enter.prevent="choose"
                /><button type="button" aria-label="Schließen" @click="focus"><X /></button>
              </div>
              <div class="results" role="listbox" id="targets" aria-label="Sessions" aria-multiselectable="true">
                <button
                  v-for="(s, n) in matches"
                  :key="s.name"
                  :id="'target-' + n"
                  role="option"
                  :aria-selected="selected.some((t) => t.name === s.name)"
                  type="button"
                  :class="{ highlight: index === n }"
                  @click="toggle(s)"
                >
                  <Check v-if="selected.some((t) => t.name === s.name)" /><MessageSquare v-else /><span
                    >{{ s.name }}<small>{{ s.model }} · {{ s.folder }}</small></span
                  ><small class="push">{{ active(s) ? 'Läuft' : 'Frei' }}</small>
                </button>
                <small v-if="!matches.length">Keine passende Session</small>
              </div>
              <div class="line">
                <button type="button" @click="openNew"><Plus />Neue Subsession</button
                ><button type="button" class="push link" @click="focus">Fertig</button>
              </div>
            </template>
          </NativePopover>
          <div v-if="selected.length || council" class="line recipients">
            <small>{{ isCouncil ? 'Council' : 'An' }}</small>
            <button
              v-for="s in selected"
              :key="s.name"
              type="button"
              class="chip"
              :aria-label="s.name + ' entfernen'"
              @click="remove(s)"
            >
              {{ s.name }}{{ s.fresh ? ' · neu' : active(s) ? ' · läuft' : '' }}<X />
            </button>
            <button type="button" aria-label="Hinzufügen" @click="picker(council)"><Plus /></button>
            <button
              type="button"
              class="push"
              aria-label="Adressierung aufheben"
              @click="
                selected = [];
                council = false;
                focus()
              "
            >
              <X />
            </button>
          </div>
          <small v-if="isCouncil && selected.length < 2">Wähle mindestens zwei Sessions.</small>
          <textarea
            ref="input"
            :aria-label="
              isCouncil
                ? 'Frage an das Council'
                : selected.length
                  ? 'Nachricht an ' + selected[0]?.name
                  : 'Nachricht an Chief of Staff'
            "
            v-model="draft"
            rows="3"
            maxlength="4096"
            :placeholder="
              isCouncil
                ? 'Gemeinsame Frage stellen …'
                : selected.length
                  ? 'Nachricht schreiben …'
                  : 'Chief of Staff schreiben oder @ für Sessions …'
            "
            @input="typed"
            @focus="menu = ''"
            @keydown.enter.exact.prevent="!$event.isComposing && submit()"
          />
          <div class="line tools">
            <button type="button" class="sessions" :aria-expanded="!!menu" @click="menu = menu ? '' : 'actions'">
              <AtSign />Sessions<ChevronDown />
            </button>
            <button type="button" :class="{ link: grant }" @click="show('grant')">
              <ShieldCheck />Delegation {{ grant ? '· ' + budget + '/10' : 'aus' }}
            </button>
            <button class="button primary push" :disabled="!valid">
              {{ selected.length || council ? 'Vorschau' : action
              }}<ChevronRight v-if="selected.length || council" /><ArrowUp v-else />
            </button>
          </div>
        </form>
        <small class="hint"
          >{{ selected.length || council ? 'Enter öffnet die Vorschau' : 'Enter zum Senden' }} · Umschalt + Enter für
          eine neue Zeile</small
        >
      </footer>
    </main>
    <dialog ref="modal" aria-labelledby="dialog-title" @click.stop>
      <div class="line">
        <strong id="dialog-title">{{
          dialog === 'new'
            ? 'Neue Subsession'
            : dialog === 'view'
              ? viewed?.name
              : dialog === 'grant'
                ? 'Delegation für Chief of Staff'
                : action
        }}</strong
        ><button class="push" aria-label="Schließen" @click="close"><X /></button>
      </div>
      <template v-if="dialog === 'new'">
        <DefaultAgentChoice :model-value="preset" @update:model-value="selectAgent" />
        <label
          >Session-Name<input v-model="role" maxlength="40" :aria-invalid="exists(role)" @keydown.enter="add"
        /></label>
        <small v-if="exists(role)" role="alert">Dieser Name ist bereits vergeben. Wähle einen anderen Namen.</small>
        <div class="settings">
          <label
            >Modell<select v-model="provider">
              <option>Claude Sonnet</option>
              <option>Codex</option>
            </select></label
          >
          <label
            >Arbeitsordner<select v-model="folder">
              <option>Minimap</option>
              <option>checkout</option>
              <option>release</option>
            </select></label
          >
        </div>
        <p class="scope"><ShieldCheck />Nur Lesezugriff · Delegation aus</p>
        <button class="button primary" :disabled="!role.trim() || exists(role)" @click="add">
          Zum Entwurf hinzufügen
        </button>
      </template>
      <template v-if="dialog === 'grant'">
        <p>
          Der Chief of Staff darf Migration und QA direkt beauftragen, QA bei Bedarf starten und die Antworten
          zusammenführen.
        </p>
        <p>
          Probiere „Frag Migration“, „Starte QA“ oder „Berufe ein Council ein“. Jede Stimme und die Auswertung kosten je
          eine Aktion.
        </p>
        <p v-if="grant && budget < 3">
          Für ein weiteres Council reicht das Budget nicht. Du kannst weiterhin selbst senden.
        </p>
        <section class="voice">
          {{ budget }} von 10 Aktionen übrig · {{ starts }} neue Sessions möglich<br />Maximal zwei parallele Aufträge ·
          Nur Lesezugriff<br />Gilt bis zum Neuladen oder Widerruf.
        </section>
        <button class="button primary" @click="permit">
          {{ grant ? 'Widerrufen' : 'Für diese Session erlauben' }}
        </button>
        <button
          v-if="!grant && !occupied && !parked"
          @click="
            draft = 'Berufe ein Council mit Migration und QA ein. Können wir am Freitag veröffentlichen?';
            selected = [];
            council = false;
            permit()
          "
        >
          Erlauben und Beispiel einsetzen
        </button>
      </template>
      <template v-if="dialog === 'view' && viewed">
        <small>{{ viewed.model }} · {{ viewed.folder }} · {{ active(viewed) ? 'Läuft' : 'Frei' }}</small>
        <p v-if="!related(viewed).length">Noch keine Nachrichten mit dem Chief of Staff.</p>
        <section v-for="(j, n) in related(viewed)" :key="n" class="voice">
          <small>{{ j.agent ? 'Agent' : 'Mensch' }} aus Chief of Staff</small>
          <p>{{ j.question }}</p>
          <p v-if="completed(j).some((v) => v.target.name === viewed?.name)">{{ viewed.answer }}</p>
          <small v-else>{{ j.voices.find((v) => v.target.name === viewed?.name)?.status }}</small>
        </section>
        <button v-if="!parked" class="button primary" @click="reply(viewed)">Direkt anschreiben</button>
      </template>
      <template v-if="dialog === 'review'">
        <p>
          {{
            isCouncil
              ? 'Jede Session erhält die Frage unabhängig.'
              : 'Nur die ausgewählte Session erhält die Nachricht.'
          }}
          Der bisherige Verlauf bleibt privat.
        </p>
        <section v-for="s in selected" :key="s.name" class="voice">
          {{ s.name }} · {{ s.fresh ? 'Neu · Nur lesen' : active(s) ? 'Wartet auf freien Turn' : 'Frei'
          }}<small>{{ s.roleTitle ? s.roleTitle + ' · ' : '' }}{{ s.model }} · {{ s.folder }}</small>
        </section>
        <p class="preview">{{ draft }}</p>
        <div class="line">
          <button @click="close">Bearbeiten</button
          ><button class="button primary push" @click="dispatch(false)">{{ action }}<ArrowUp /></button>
        </div>
      </template>
    </dialog>
  </div>
</template>
<style scoped src="./chief.css"></style>
