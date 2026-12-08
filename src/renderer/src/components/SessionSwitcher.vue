<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, useId, useTemplateRef, watch } from 'vue'
import type { Session } from '../../../shared/session'
import { useMessages } from '../i18n'
import { isComplete } from '../start-steps'
import { originWord, statusClass, sessionStatusWord, titleOf } from '../status'
import { canOpen, useTerminalsStore } from '../stores/terminals'
import SwitchRowEnd from './SwitchRowEnd.vue'

const props = defineProps<{
  sessions: Session[]
  activeId?: string | undefined
  otherHalfId?: string | undefined
}>()
const emit = defineEmits<{ open: [sessionId: string] }>()

const terminals = useTerminalsStore()
const t = useMessages()
const root = useTemplateRef('root')
const trigger = useTemplateRef('trigger')
const panel = useTemplateRef('panel')
const panelId = useId()
const expanded = ref(false)

/** Dieselbe Reihenfolge wie im Raster und in den Zählern (app-rahmen/21, F5). */
const statuses = ['needs-you', 'free', 'running', 'ended', undefined] as const
const available = computed(() => props.sessions.filter((session) =>
  !session.archived && session.location !== 'nowhere' && canOpen(session)
))
const groups = computed(() => statuses.flatMap((status) => {
  const sessions = available.value.filter((session) => session.status === status)
  if (!sessions.length) return []
  const label = status ? sessionStatusWord(status) : t.value.environment.switcher.unknown
  return [{ status, key: status ?? 'unknown', sessions, label, heading: label[0]!.toUpperCase() + label.slice(1) }]
}))
const otherSessions = computed(() => groups.value.flatMap(({ sessions }) => sessions)
  .filter(({ id }) => id !== props.activeId))
/** Eine neue Session, die noch startet, steht nicht kurz mit „unbekannt“ oben rechts (T7). */
function startsFresh(session: Session): boolean {
  const build = terminals.builds.get(session.id)
  if (build?.fresh) return !isComplete(build) || !session.status
  // Die Erkennung kann sie finden, bevor der Start ihre ID kennt, und sie
  // schon im Hintergrund anhängen.
  return !!terminals.newSession && !session.status
}
const shortcuts = computed(() => otherSessions.value.filter((session) => !startsFresh(session)).slice(0, 2))
const waiting = computed(() => otherSessions.value.filter(({ status }) => status === 'needs-you').length)
/**
 * Was die Zahl am Knopf sagt (F24): die wartenden Sessions, die kein Chip daneben
 * zeigt, amber; sonst wie viele es gibt. Ab 800 px zeigt die Leiste nur den
 * ersten Chip, unter 545 px keinen (siehe @container): darum drei Fassungen.
 */
function badge(chips: number): { attention: boolean; text: string } {
  const shown = shortcuts.value.slice(0, chips).filter(({ status }) => status === 'needs-you').length
  const rest = waiting.value - shown
  if (!rest) return { attention: false, text: String(available.value.length) }
  const words = t.value.environment.switcher.needsYou(rest)
  return { attention: true, text: shown ? `+${words}` : words }
}
const badges = computed(() => [
  { width: 'wide', ...badge(2) },
  { width: 'mid', ...badge(1) },
  { width: 'narrow', ...badge(0) }
].map((shown) => ({ ...shown, classes: [shown.width, shown.attention ? 'attention status-needs-you' : 'count'] })))
const summary = computed(() => t.value.environment.switcher.summary(available.value.length, waiting.value))

function rowDetails(session: Session): string {
  if (session.status === 'needs-you' && session.lastMessage) return session.lastMessage
  return [originWord(session), session.model].filter(Boolean).join(' · ')
}

function nameOf(session: Session): string {
  return titleOf(session)
}

function shortcutLabel(session: Session): string {
  const words = t.value.environment.switcher
  const status = session.status ? sessionStatusWord(session.status) : words.statusUnknown
  return [nameOf(session), status, session.id === props.otherHalfId && words.otherHalf].filter(Boolean).join(' · ')
}

/** Das Statuswort am Schnellziel; ohne Status „unbekannt“. */
function shortcutStatus(session: Session): string {
  return session.status ? sessionStatusWord(session.status) : t.value.environment.switcher.unknown
}

/** Am Eintrag der Liste: „Aktuell“ oder „Nebenan geöffnet“; sonst steht dort ein Pfeil. */
function openLabel(session: Session): string | undefined {
  const words = t.value.environment.switcher
  if (session.id === props.activeId) return words.current
  if (session.id === props.otherHalfId) return words.otherHalf
  return undefined
}

function ariaCurrent(session: Session): 'true' | undefined {
  return session.id === props.activeId ? 'true' : undefined
}

function focusRow(sessionId?: string): void {
  const popup = panel.value
  if (!expanded.value || !popup) return
  const rows = [...popup.querySelectorAll<HTMLButtonElement>('.switch-row')]
  const destination = rows.find((row) => row.dataset.sessionId === sessionId) ??
    rows.find((row) => !row.hasAttribute('aria-current')) ?? rows[0] ?? popup
  destination.focus()
}

async function showPanel(): Promise<void> {
  expanded.value = true
  await nextTick()
  focusRow()
}

function closePanel(restore = false): void {
  if (!expanded.value) return
  expanded.value = false
  if (restore) trigger.value?.focus({ preventScroll: true })
}

function togglePanel(): void {
  if (expanded.value) closePanel(true)
  else void showPanel()
}

function openSession(sessionId: string): void {
  closePanel()
  // Das gewählte Schnellziel verschwindet aus der Leiste, sobald es aktiv ist.
  trigger.value?.focus({ preventScroll: true })
  emit('open', sessionId)
}

function navigate(event: KeyboardEvent): void {
  const options = [...(panel.value?.querySelectorAll<HTMLButtonElement>('.switch-row') ?? [])]
  if (!options.length) return
  const current = options.indexOf(document.activeElement as HTMLButtonElement)
  let next: number
  switch (event.key) {
    case 'Home':
      next = 0
      break
    case 'End':
      next = options.length - 1
      break
    case 'ArrowDown':
      next = (current + 1) % options.length
      break
    case 'ArrowUp':
      next = (current < 0 ? options.length - 1 : current + options.length - 1) % options.length
      break
    default:
      return
  }
  event.preventDefault()
  options[next]?.focus()
}

function pointerOutside(event: PointerEvent): void {
  if (expanded.value && event.target instanceof Node && !root.value?.contains(event.target)) {
    closePanel()
  }
}

function focusOutside(event: FocusEvent): void {
  if (event.relatedTarget instanceof Node && !root.value?.contains(event.relatedTarget)) {
    closePanel()
  }
}

function dismissOnEscape(event: KeyboardEvent): void {
  if (!expanded.value || event.key !== 'Escape') return
  // Ein Esc im Umschalter schließt weder Vorschau noch Session.
  event.preventDefault()
  event.stopPropagation()
  closePanel(true)
}

/** „Session wechseln …“ im Menü: die Liste auf, der Fokus darin. */
defineExpose({ open: showPanel })

watch(
  () => terminals.searchOpen || terminals.dialogOpen || terminals.pickerOpen || !!terminals.renameId,
  (blocked) => { if (blocked) closePanel() }
)
watch(groups, async () => {
  const focused = document.activeElement
  if (!expanded.value || !(focused instanceof HTMLElement) || !panel.value?.contains(focused)) return
  const sessionId = focused.dataset.sessionId
  await nextTick()
  // Beim Statuswechsel kann der fokussierte Eintrag in eine andere Gruppe ziehen.
  if (document.activeElement === document.body || document.activeElement === panel.value) focusRow(sessionId)
})
onMounted(() => {
  document.addEventListener('pointerdown', pointerOutside, true)
  document.addEventListener('keydown', dismissOnEscape, true)
})
onUnmounted(() => {
  document.removeEventListener('pointerdown', pointerOutside, true)
  document.removeEventListener('keydown', dismissOnEscape, true)
})
</script>

<template>
  <nav ref="root" class="switches" :aria-label="t.environment.switcher.label" @focusout="focusOutside">
    <button
      v-for="session in shortcuts"
      :key="session.id"
      type="button"
      class="button switch-shortcut"
      :class="statusClass(session.status)"
      :aria-label="shortcutLabel(session)"
      :title="shortcutLabel(session)"
      @click="openSession(session.id)"
    >
      <!-- Derselbe Punkt mit Wort wie überall, auch für „braucht dich“ (F4, Q7). -->
      <span class="dot marker" aria-hidden="true"></span>
      <bdi class="truncate">{{ nameOf(session) }}</bdi>
      <span class="shortcut-status">{{ shortcutStatus(session) }}</span>
    </button>
    <button
      ref="trigger"
      type="button"
      class="button switch-trigger"
      :aria-label="summary"
      :title="t.environment.switcher.title"
      :aria-controls="panelId"
      :aria-expanded="expanded"
      aria-haspopup="dialog"
      @click="togglePanel"
      @keydown.down.prevent="showPanel"
    >
      <svg class="icon stacks" viewBox="0 0 16 16" aria-hidden="true">
        <path d="m8 2 6 3.5L8 9 2 5.5 8 2Zm6 6L8 11.5 2 8m12 2.5L8 14l-6-3.5" />
      </svg>
      <span>{{ t.environment.switcher.sessions }}</span>
      <span
        v-for="shown in badges"
        :key="shown.width"
        :class="shown.classes"
        aria-hidden="true"
      >
        <span v-if="shown.attention" class="dot marker"></span>
        {{ shown.text }}
      </span>
      <svg class="icon chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
    </button>
    <div
      v-show="expanded"
      :id="panelId"
      ref="panel"
      class="switch-panel"
      role="dialog"
      :aria-labelledby="`${panelId}-title`"
      tabindex="-1"
      @keydown="navigate"
    >
      <header class="switch-panel-head">
        <h2 :id="`${panelId}-title`">{{ t.environment.switcher.title }}</h2>
        <span>{{ t.environment.switcher.activeCount(available.length) }}</span>
      </header>
      <section
        v-for="group in groups"
        :key="group.key"
        class="switch-group"
        :class="statusClass(group.status)"
      >
        <h3>
          <span class="dot marker" aria-hidden="true"></span>
          {{ group.heading }}
        </h3>
        <button
          v-for="session in group.sessions"
          :key="session.id"
          class="switch-row"
          type="button"
          :data-session-id="session.id"
          :aria-current="ariaCurrent(session)"
          @click="openSession(session.id)"
        >
          <span class="row-label">
            <bdi class="truncate">{{ nameOf(session) }}</bdi>
            <small class="row-detail">{{ rowDetails(session) }}</small>
          </span>
          <SwitchRowEnd :label="openLabel(session)" />
        </button>
      </section>
      <p v-if="!available.length" class="empty">{{ t.environment.switcher.empty }}</p>
    </div>
  </nav>
</template>

<style scoped>
.switches {
  position: relative;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin-left: auto;
}

.switches :is(.switch-shortcut, .switch-trigger) {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 9px;
  white-space: nowrap;
  font-size: var(--text-s);
}

.switch-shortcut {
  min-width: 0;
  max-width: 290px;
}

.switch-shortcut.status-needs-you {
  background: var(--amber-bg);
  border-color: var(--amber-line);
}

.switch-shortcut.status-needs-you:hover {
  background: var(--amber-bg-strong);
  border-color: var(--amber-line-strong);
}

.truncate {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.shortcut-status,
.switch-group h3 {
  color: var(--status-color, var(--muted));
}

.shortcut-status {
  font-size: var(--text-s);
}

.switch-trigger {
  flex: none;
  font-weight: 650;
}

.switch-trigger[aria-expanded='true'] {
  background: var(--hover);
  border-color: var(--line-hover);
}

.switch-trigger[aria-expanded='true'] .chevron {
  transform: rotate(180deg);
}

.icon,
.marker {
  flex: none;
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.3;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.switch-trigger > .icon,
.count,
.row-arrow {
  color: var(--muted);
}

.count {
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

.marker {
  color: var(--status-color, var(--muted));
}

.dot.marker {
  width: 7px;
  height: 7px;
  margin-inline: 3.5px;
  border-radius: 50%;
  background: currentColor;
}

.attention {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 1px 5px;
  border-radius: var(--radius-s);
  background: var(--amber-bg-strong);
  color: var(--amber);
  font-size: var(--text-s);
}

.switch-panel {
  position: absolute;
  z-index: 20;
  inset: calc(100% + 5px) 0 auto auto;
  box-sizing: border-box;
  width: min(386px, calc(100vw - 24px));
  max-height: calc(100dvh - 150px);
  overflow: auto;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  background: var(--surface);
}

.switch-panel-head {
  position: sticky;
  z-index: 1;
  top: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--line);
  background: var(--surface);
}

.switch-panel-head h2 {
  margin: 0;
  font-size: var(--text-base);
  font-weight: 670;
}

.switch-panel-head > span {
  color: var(--muted);
  font-size: var(--text-s);
}

.switch-group {
  padding: 7px;
}

.switch-group + .switch-group {
  border-top: 1px solid var(--line);
}

.switch-group h3 {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0;
  padding: 3px 7px 5px;
  font-size: var(--text-s);
  font-weight: 650;
}

.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  min-height: 46px;
  padding: 6px 7px;
  scroll-margin-block: 42px 5px;
  border: 0;
  border-radius: var(--radius-s);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.switch-row:is(:hover, :focus-visible) {
  background: var(--selected);
  outline-offset: -2px;
}

.row-label {
  display: grid;
  gap: 2px;
  min-width: 0;
  font-size: var(--text-m);
  font-weight: 640;
}

.row-detail {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 400;
  overflow-wrap: anywhere;
}

.status-needs-you .row-detail {
  -webkit-line-clamp: 2;
}

.open-label {
  flex: none;
  padding: 1px 5px;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  color: var(--muted);
  font-size: var(--text-s);
}

.switch-row[aria-current='true'] .open-label {
  border-color: var(--line-hover);
  color: var(--accent);
}

.empty {
  margin: 0;
  padding: 18px 12px;
  color: var(--muted);
  font-size: var(--text-s);
}

/* Je Breite die Fassung der Zahl, die zu den sichtbaren Chips passt (F24). */
.switch-trigger :is(.mid, .narrow) { display: none; }
.attention .dot.marker { margin-inline: 0; }

@container (max-width: 800px) {
  .switch-shortcut:nth-of-type(2) { display: none; }
  .switch-trigger .wide { display: none; }
  .switch-trigger .mid { display: inline-flex; }
}

@container (max-width: 545px) {
  .switches .switch-shortcut { display: none; }
  .switch-trigger .stacks { display: none; }
  .switch-trigger .mid { display: none; }
  .switch-trigger .narrow { display: inline-flex; }
}

/* Im Kontrastmodus von Windows fällt die Füllung weg; der Rand hält den Punkt sichtbar (U25). */
@media (forced-colors: active) {
  .dot.marker {
    border: 1px solid CanvasText;
  }
}
</style>
