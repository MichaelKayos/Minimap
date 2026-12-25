<script setup lang="ts">
/**
 * Der Clickdummy releases/01: die Ansicht „Releases“ im Feature Backlog (D6) als Planungsfläche mit Bahnen (D14) und
 * die Seite eines Releases, im Raum des Hauptbereichs der App. Der Kopf des Feature Backlogs ist nachgebildet: Titel,
 * Umschalter „Features | Releases“ und „Neues Release …“. Was die App schreiben würde, steht im Protokoll des Panels.
 */
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import { runningPipeline } from './daten'
import Dialoge from './Dialoge.vue'
import { useDraft } from './kontext'
import PlanungsFlaeche from './PlanungsFlaeche.vue'
import ReleaseSeite from './ReleaseSeite.vue'

const { state } = useClickdummy()
const { planning, view, t } = useDraft()
const dialogs = useTemplateRef('dialogs')

const page = computed(() => (view.page ? planning.releaseOf(view.page) : undefined))
const first = computed(() => planning.openReleases.value[0]?.version)
const second = computed(() => planning.openReleases.value[1]?.version)
const closedCount = computed(() => planning.closedReleases.value.filter((release) => !release.invalid).length)

/** Die drei Züge des Zustands „Änderungen“: ein Feature einplanen, ein Ticket einplanen, eines verschieben. */
function sampleMoves(): void {
  if (!second.value || !first.value) return
  planning.drop(second.value, { kind: 'feature', id: 'updates', from: first.value })
  planning.drop(second.value, { kind: 'ticket', id: 'sessions/28' })
  planning.drop(planning.openReleases.value[2]?.version ?? second.value, { kind: 'feature', id: 'projektkarte' })
}

watch(
  state,
  async (name) => {
    planning.discard()
    planning.dragged.value = undefined
    planning.target.value = undefined
    Object.assign(view, { page: undefined, closed: name === 'abgeschlossen', tab: 'scope', dialog: undefined, menu: undefined })
    if (name === 'ziehen' && second.value) {
      planning.dragged.value = { kind: 'feature', id: 'updates', from: first.value ?? '' }
      planning.target.value = second.value
    }
    if (name === 'aenderungen' || name === 'diff') sampleMoves()
    if (name === 'diff') view.dialog = { kind: 'diff' }
    if (name === 'neues-ticket' && second.value) {
      view.dialog = { kind: 'ticket', version: second.value }
      await nextTick()
      dialogs.value?.fillTicket('Hinweis auf neue Version im Fenstertitel')
    }
    if (name === 'neues-release') {
      view.dialog = { kind: 'release' }
      await nextTick()
      dialogs.value?.fillRelease('0.4.0', 'Integrationen', '2027-05-03')
    }
    if (['release', 'freigabe', 'pipeline-start', 'pipeline', 'notes', 'veroeffentlichen'].includes(name)) view.page = first.value
    if (name === 'freigabe') view.tab = 'readiness'
    if (name === 'pipeline-start') view.tab = 'pipeline'
    if (name === 'pipeline') {
      view.tab = 'pipeline'
      const release = first.value ? planning.releaseOf(first.value) : undefined
      if (release) release.pipeline = runningPipeline()
    }
    if (name === 'notes') view.tab = 'notes'
    if (name === 'veroeffentlichen' && first.value) view.dialog = { kind: 'publish', version: first.value }
    if (name === 'veroeffentlicht') {
      view.page = planning.closedReleases.value.find((release) => release.status === 'released')?.version
      view.tab = 'followUp'
    }
  },
  { immediate: true }
)
</script>

<template>
  <main class="draft">
    <section class="page releases">
      <header v-if="!page">
        <div class="title-row">
          <div class="heading">
            <h1 class="page-title">{{ t.backlogTitle }}</h1>
            <div class="segmented" role="group" :aria-label="t.viewLabel">
              <button type="button" aria-pressed="false">{{ t.views.features }}</button>
              <button type="button" aria-pressed="true">{{ t.views.releases }}</button>
            </div>
          </div>
          <div class="actions">
            <div v-if="planning.releases.value.length" class="segmented" role="group" :aria-label="t.listLabel">
              <button type="button" :aria-pressed="!view.closed" @click="view.closed = false">
                {{ t.lists.open }} <span class="count">{{ planning.openReleases.value.length }}</span>
              </button>
              <button type="button" :aria-pressed="view.closed" @click="view.closed = true">
                {{ t.lists.closed }} <span class="count">{{ closedCount }}</span>
              </button>
            </div>
            <button type="button" class="button" @click="view.dialog = { kind: 'release' }">{{ t.newRelease }}</button>
          </div>
        </div>
      </header>
      <div v-else class="page-top"></div>
      <ReleaseSeite v-if="page" :release="page" />
      <PlanungsFlaeche v-else />
    </section>
    <Dialoge ref="dialogs" />
  </main>
</template>

<style scoped>
/* Der Raum des Hauptbereichs: volle Höhe des Fensters, der Kopf steht, die Fläche darunter füllt den Rest. */
.draft {
  display: flex;
  height: 100vh;
  background: var(--base);
  container-type: inline-size;
}

.page.releases {
  flex: 1;
}

.heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 18px;
}

.heading .page-title {
  margin: 0;
}

.segmented button {
  gap: 6px;
  min-height: 28px;
  padding: 2px 14px;
  font: inherit;
  font-size: var(--text-m);
}

.segmented .count {
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

.actions {
  align-items: center;
}

.page-top {
  height: var(--page-top);
  flex-shrink: 0;
}
</style>
