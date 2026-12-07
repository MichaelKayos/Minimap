<script setup lang="ts">
/**
 * Die Feature-Übersicht: Kopf mit Basisordner und Zählung, Aktionen und die
 * Liste der Features. Features, bei denen eine Session dich braucht, stehen
 * oben und sagen es („1 braucht dich“), danach die mit laufender Session.
 */
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { countTickets, matchesFeature } from '../../../../shared/workflow/board'
import { appShortcut as shortcut } from '../../app/shortcut'
import { useMessages } from '../../i18n'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import LoadingNotice from '../LoadingNotice.vue'
import { byAttention } from './config-form'

defineEmits<{ back: [] }>()

const workflow = useWorkflowStore()
const t = useMessages()
const search = useTemplateRef('search')

/** Eingestellte nur mit „Eingestellte zeigen“. */
const visible = computed(() => workflow.features.filter((feature) => workflow.showSunset || !feature.sunset))
const sunsetCount = computed(() => workflow.features.filter(({ sunset }) => sunset).length)
const shown = computed(() => byAttention(
  visible.value.filter((feature) => matchesFeature(feature, workflow.featureQuery)),
  workflow.attentionOf
))
const searching = computed(() => workflow.featureQuery.trim() !== '')

/** Enter in der Suche öffnet den ersten Treffer. */
function openFirst(): void {
  const first = shown.value[0]
  if (first) workflow.showBoard(first.id)
}

type Stats = ReturnType<typeof countTickets> & { total: number; done: number; stuck: number }

/**
 * Zähler je sichtbarem Feature, einmal gerechnet. `done` und `stuck` sind die Anteile
 * geschlossener und blockierter Tickets an den nicht archivierten, für den Fortschrittsbalken.
 */
const stats = computed(() => {
  const all = new Map<string, Stats>()
  for (const feature of visible.value) {
    const own = workflow.ticketsOf(feature.id)
    const counts = countTickets(own, workflow.tickets)
    const active = counts.open + counts.closed
    all.set(feature.id, {
      ...counts,
      total: own.length,
      done: active ? (counts.closed / active) * 100 : 0,
      stuck: active ? (counts.blocked / active) * 100 : 0
    })
  }
  return all
})

function statsOf(id: string): Stats {
  return stats.value.get(id) ?? { open: 0, blocked: 0, closed: 0, archived: 0, total: 0, done: 0, stuck: 0 }
}

/** Offene Tickets der sichtbaren Features, für die Kopfzeile. */
const openTotal = computed(() => [...stats.value.values()].reduce((sum, one) => sum + one.open, 0))

/* Hinweise zum Basisordner: Fehler gerahmt in Rot; ein fehlender Ordner ruhig, ohne Features im leeren Zustand. */
const problem = computed(() => workflow.snapshot?.problem)
const missingInEmpty = computed(() => problem.value === 'missing' && !workflow.features.length)
const unreadableShown = computed(() => workflow.snapshot?.unreadable.slice(0, 3) ?? [])
const unreadableMore = computed(() => Math.max(0, (workflow.snapshot?.unreadable.length ?? 0) - 3))

function configure(): void {
  if (workflow.config) workflow.configOpen = true
}

/* Strg/Cmd+F setzt den Fokus in die Suche, solange die Übersicht offen ist und kein Dialog. */
const searchKey = computed(() => shortcut.label('F'))

function onKey(event: KeyboardEvent): void {
  if (!event[shortcut.modifier] || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'f') return
  // Mit dem Fokus in der Seitenleiste gehört Strg+F der Session-Suche dort (sessions/42).
  if (event.defaultPrevented) return
  if (document.querySelector('dialog[open]') || !search.value) return
  event.preventDefault()
  search.value.focus()
  search.value.select()
}

onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <section class="workflow-page features" aria-labelledby="features-title">
    <header>
      <button type="button" class="button quiet back" @click="$emit('back')">
        <AppIcon name="back" /> {{ t.workflow.features.back }}
      </button>
      <div class="title-row">
        <div class="heading">
          <h1 id="features-title" tabindex="-1">{{ t.workflow.features.title }}</h1>
          <p v-if="workflow.snapshot" class="meta">
            <span class="visually-hidden">{{ t.workflow.features.rootLabel }}</span>
            <code class="root" :title="t.workflow.features.rootLabel">{{ workflow.snapshot.root }}/</code>
            <span aria-hidden="true">·</span>
            <span>{{ t.workflow.features.count(visible.length) }}</span>
            <template v-if="visible.length">
              <span aria-hidden="true">·</span>
              <span>{{ t.workflow.features.openTickets(openTotal) }}</span>
            </template>
          </p>
        </div>
        <div class="actions">
          <button
            type="button"
            class="button quiet"
            :aria-disabled="!workflow.config"
            :title="workflow.config ? undefined : t.workflow.features.configureLoading"
            @click="configure"
          >
            <AppIcon name="settings" /> {{ t.workflow.features.configure }}
          </button>
          <button v-if="workflow.features.length" type="button" class="button" @click="workflow.newFeatureOpen = true">
            <AppIcon name="plus" /> {{ t.workflow.features.newFeature }}
          </button>
        </div>
      </div>
    </header>
    <div class="body">
      <LoadingNotice v-if="!workflow.snapshot" :label="t.workflow.features.loading" />
      <template v-else>
        <p v-if="problem && !missingInEmpty" class="problem" :class="{ error: problem !== 'missing' }" :role="problem === 'missing' ? 'status' : 'alert'">
          {{ t.workflow.features.rootProblem(workflow.snapshot.root, problem) }}
          <template v-if="problem === 'missing'"> {{ t.workflow.features.missingRootHint }}</template>
        </p>
        <div v-if="workflow.snapshot.unreadable.length" class="problem error" role="alert">
          <p>{{ t.workflow.features.unreadableHead(workflow.snapshot.unreadable.length) }}</p>
          <ul class="paths">
            <li v-for="path in unreadableShown" :key="path"><code>{{ path }}</code></li>
            <li v-if="unreadableMore">{{ t.workflow.features.unreadableMore(unreadableMore) }}</li>
          </ul>
        </div>
        <div v-if="workflow.features.length" class="filters">
          <span class="search-field">
            <input
              ref="search"
              v-model="workflow.featureQuery"
              type="search"
              class="search"
              :placeholder="t.workflow.features.search"
              :aria-label="t.workflow.features.search"
              :aria-keyshortcuts="shortcut.modifier === 'metaKey' ? 'Meta+F' : 'Control+F'"
              aria-controls="feature-list"
              @keydown.enter.prevent="openFirst"
            />
            <kbd v-if="!workflow.featureQuery" aria-hidden="true" :title="t.workflow.features.searchShortcut(searchKey)">{{ searchKey }}</kbd>
          </span>
          <label v-if="sunsetCount" class="toggle"><input v-model="workflow.showSunset" type="checkbox" /> {{ t.workflow.features.showSunset(sunsetCount) }}</label>
        </div>
        <!-- Die Zahl steht im Kopf; hier nur beim Suchen sichtbar, sonst nur für Screenreader. -->
        <p id="feature-list-heading" class="list-heading" :class="{ 'visually-hidden': !searching }" role="status">
          {{ searching ? t.workflow.features.shown(shown.length, visible.length) : t.workflow.features.count(visible.length) }}
        </p>
        <ul v-if="shown.length" id="feature-list" class="feature-list" aria-labelledby="feature-list-heading">
          <li v-for="feature in shown" :key="feature.id">
            <button
              type="button"
              class="feature-row"
              :class="{ sunset: feature.sunset, 'needs-you': workflow.attentionOf(feature.id).needsYou }"
              @click="workflow.showBoard(feature.id)"
            >
              <span class="label">
                <span class="name">
                  <strong>{{ feature.title }}</strong>
                  <span v-if="feature.sunset" class="badge">{{ t.workflow.features.sunsetBadge }}</span>
                </span>
                <span v-if="feature.description" class="description">{{ feature.description }}</span>
                <span class="path">{{ feature.path }}/</span>
              </span>
              <span class="progress">
                <span v-if="workflow.attentionOf(feature.id).needsYou || workflow.attentionOf(feature.id).running" class="attention">
                  <span v-if="workflow.attentionOf(feature.id).needsYou" class="chip status-needs-you">
                    <span class="dot" aria-hidden="true"></span>
                    <span class="status-word">{{ t.workflow.needsYou.count(workflow.attentionOf(feature.id).needsYou) }}</span>
                  </span>
                  <span v-if="workflow.attentionOf(feature.id).running" class="chip status-running">
                    <span class="dot" aria-hidden="true"></span>
                    <span class="status-word">{{ t.workflow.needsYou.running(workflow.attentionOf(feature.id).running) }}</span>
                  </span>
                </span>
                <template v-if="statsOf(feature.id).total">
                  <span class="bar" aria-hidden="true">
                    <span class="done" :style="{ width: `${statsOf(feature.id).done}%` }" />
                    <span class="stuck" :style="{ width: `${statsOf(feature.id).stuck}%` }" />
                  </span>
                  <span class="counts">
                    <span class="count-group">
                      <span :class="{ zero: !statsOf(feature.id).open }"><strong>{{ statsOf(feature.id).open }}</strong> {{ t.workflow.counts.open }}</span>
                      <span v-if="statsOf(feature.id).blocked" class="blocked">{{ t.workflow.counts.blockedOf('lead') }} <AppIcon name="lock" /><strong>{{ statsOf(feature.id).blocked }}</strong> {{ t.workflow.counts.blocked }}{{ t.workflow.counts.blockedOf('trail') }}</span>
                    </span>
                    <span class="separator" aria-hidden="true">·</span>
                    <span :class="{ zero: !statsOf(feature.id).closed }"><strong>{{ statsOf(feature.id).closed }}</strong> {{ t.workflow.counts.closed }}</span>
                  </span>
                </template>
                <span v-else class="none">{{ t.workflow.features.noTickets }}</span>
              </span>
              <span class="visually-hidden">{{ t.workflow.features.openSuffix }}</span>
              <AppIcon name="arrow" class="go" />
            </button>
          </li>
        </ul>
        <p v-else-if="visible.length" class="empty">{{ t.workflow.features.noMatch(workflow.featureQuery.trim()) }}</p>
        <p v-else-if="sunsetCount" class="empty">{{ t.workflow.features.allSunset }}</p>
        <div v-else class="empty">
          <AppIcon name="folder" class="empty-glyph" />
          <p>{{ t.workflow.features.empty }}</p>
          <p class="hint">
            <template v-if="missingInEmpty">
              {{ t.workflow.features.rootProblem(workflow.snapshot.root, 'missing') }} {{ t.workflow.features.missingRootHint }}
            </template>
            <template v-else>{{ t.workflow.features.emptyHint(workflow.snapshot.root) }}</template>
          </p>
          <!-- Der eine helle Knopf der Ansicht: Ohne Features ist das der Weg hinein. -->
          <button type="button" class="button primary empty-action" @click="workflow.newFeatureOpen = true">
            <AppIcon name="plus" /> {{ t.workflow.features.newFeature }}
          </button>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
/* Kopf: Überschrift mit Basisordner und Zählung darunter. */
.heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.meta .root {
  font-family: var(--mono);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.actions .button[aria-disabled='true'] {
  opacity: 0.48;
  cursor: default;
}

.actions .button.quiet[aria-disabled='true']:hover {
  color: var(--muted);
  background: transparent;
}

/* Hinweise zum Basisordner: gerahmt, Fehler in Rot. */
.problem {
  margin: 0 0 12px;
  padding: 8px 12px;
  color: var(--muted);
  font-size: var(--text-m);
  line-height: 1.5;
  overflow-wrap: anywhere;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.problem.error {
  color: var(--red);
  background: var(--red-bg);
  border-color: var(--red-line);
}

.problem p {
  margin: 0;
}

.paths {
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
}

.paths code {
  font-family: var(--mono);
  font-size: var(--text-s);
}

/* Suche und Filter: eine ruhige Zeile über der Liste. */
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-bottom: 12px;
}

.search-field {
  position: relative;
  display: flex;
  flex: 0 1 360px;
  min-width: 0;
}

.search {
  min-width: 0;
  width: 100%;
  padding-inline-end: 64px;
}

.search:hover:not(:focus) {
  border-color: var(--line-hover);
}

.search:focus-visible {
  border-color: var(--line-accent);
}

.search-field kbd {
  position: absolute;
  top: 50%;
  right: 8px;
  padding: 0 4px;
  color: var(--hidden);
  font: var(--text-s)/1.5 var(--sans);
  white-space: nowrap;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-s);
  transform: translateY(-50%);
  pointer-events: none;
}

.search:focus + kbd {
  display: none;
}

.toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 34px;
  margin-inline-start: -8px;
  padding: 0 8px;
  color: var(--muted);
  font-size: var(--text-m);
  border-radius: var(--radius-m);
  cursor: pointer;
}

.toggle:hover {
  color: var(--text);
  background: var(--hover);
}

.list-heading:not(.visually-hidden) {
  margin: 0 0 8px;
}

/* Die Liste: Zeilen als leise Karten, Abstand statt Trennlinien. */
.feature-list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.feature-row {
  --meta: clamp(240px, 30%, 300px);
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--meta) 16px;
  align-items: center;
  gap: 12px 16px;
  box-sizing: border-box;
  width: 100%;
  padding: 12px 16px;
  font: inherit;
  color: inherit;
  text-align: left;
  background: transparent;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.feature-row:hover {
  background: var(--hover);
  border-color: var(--line-hover);
}

/* Eine Session in diesem Feature braucht dich: der Rahmen der Kachel, das Wort steht im Chip. */
.feature-row.needs-you {
  background: var(--amber-bg);
  border-color: var(--amber-line-strong);
}

.feature-row.needs-you:hover {
  background: var(--amber-bg-strong);
}

.label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-width: 0;
}

.name strong {
  font-size: var(--text-base);
  font-weight: 600;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.badge {
  padding: 0 8px;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
  white-space: nowrap;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-round);
}

.description {
  display: -webkit-box;
  overflow: hidden;
  color: var(--muted);
  font-size: var(--text-m);
  line-height: 1.45;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.path {
  overflow: hidden;
  color: var(--hidden);
  font-family: var(--mono);
  font-size: var(--text-s);
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* Auf Hover reicht `hidden` nicht für 4.5:1. */
.feature-row:hover .path,
.feature-row.needs-you .path {
  color: var(--muted);
}

/* Rechts: wer dich braucht, dann der Fortschritt und die Zähler. */
.progress {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  min-width: 0;
}

.attention {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px 12px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: var(--text-s);
  white-space: nowrap;
}

.chip .dot {
  width: 7px;
  height: 7px;
  background: var(--status-color);
  border-radius: var(--radius-round);
}

/* Geschlossen in Nebelgrau, blockiert schraffiert: keine Statusfarbe für Tickets. */
.bar {
  display: flex;
  height: 4px;
  overflow: hidden;
  background: var(--line);
  border-radius: var(--radius-round);
}

.bar > span {
  height: 100%;
}

.bar .done {
  background: var(--muted);
}

.bar .stuck {
  background: repeating-linear-gradient(135deg, var(--muted) 0 2px, transparent 2px 4px);
}

.counts {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px 8px;
  color: var(--muted);
  font-size: var(--text-s);
}

.count-group,
.counts .blocked {
  white-space: nowrap;
}

.counts strong {
  color: var(--text);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.counts .zero,
.counts .zero strong {
  color: var(--hidden);
}

.counts .blocked .ui-icon {
  width: 12px;
  height: 12px;
  margin-inline-end: 2px;
  vertical-align: -1px;
}

.separator {
  color: var(--hidden);
}

.none {
  color: var(--hidden);
  font-size: var(--text-s);
  text-align: end;
}

.go {
  color: var(--hidden);
  transition: color 120ms ease, transform 120ms ease;
}

.feature-row:hover .go,
.feature-row:focus-visible .go {
  color: var(--accent);
  transform: translateX(2px);
}

/* Eingestellt: zurückgenommen, aber lesbar. */
.feature-row.sunset .name strong {
  color: var(--muted);
}

.feature-row.sunset .bar .done,
.feature-row.sunset .bar .stuck {
  background: var(--hidden);
}

/* Leere Zustände: eine gestrichelte Fläche anstelle der Liste. */
.empty {
  margin: 0;
  padding: 24px 16px;
  color: var(--muted);
  text-align: center;
  overflow-wrap: anywhere;
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-l);
}

div.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

div.empty p {
  margin: 0;
  color: var(--text);
}

div.empty .hint {
  max-width: 48ch;
  color: var(--muted);
  font-size: var(--text-m);
}

.empty-glyph {
  width: 24px;
  height: 24px;
  color: var(--hidden);
}

.empty-action {
  margin-top: 8px;
}

/* Schmal bis mittel: Zähler und Balken wandern unter den Namen. */
@container workflow (max-width: 720px) {
  .feature-row {
    grid-template-columns: minmax(0, 1fr) 16px;
    padding: 12px;
  }

  .go {
    grid-row: 1;
    grid-column: 2;
    align-self: start;
    margin-top: 2px;
  }

  .progress {
    grid-row: 2;
    grid-column: 1 / 3;
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
  }

  .attention {
    justify-content: flex-start;
  }

  .bar {
    flex: 0 1 120px;
    min-width: 48px;
  }

  .counts {
    justify-content: flex-start;
  }

  .none {
    text-align: start;
  }
}

@media (prefers-reduced-motion: reduce) {
  .feature-row,
  .go {
    transition: none;
  }

  .feature-row:hover .go,
  .feature-row:focus-visible .go {
    transform: none;
  }
}

@media (forced-colors: active) {
  .chip .dot {
    border: 1px solid CanvasText;
  }
}
</style>
