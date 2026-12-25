<script setup lang="ts">
/**
 * Die Planungsfläche (D14): links der Backlog, rechts je offenem Release eine Bahn in der Reihenfolge der Versionen,
 * am Ende die veröffentlichten, abgesagten und ungültigen Releases als Liste. Züge sammeln sich (D16): Die Leiste
 * unten nennt ihre Zahl, „Speichern …“ zeigt den Diff. Das Menü an einer Karte plant ohne Maus ein und um (D15).
 */
import { computed } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import BacklogBaum from './BacklogBaum.vue'
import { useDates, useDraft } from './kontext'
import ReleaseBahn from './ReleaseBahn.vue'

const { planning, view, t, record } = useDraft()
const date = useDates()

const closed = computed(() => planning.closedReleases.value.filter((release) => !release.invalid))
const invalid = computed(() => planning.releases.value.filter((release) => release.invalid))
const none = computed(() => planning.releases.value.length === 0)

/** Was das Menü einer Karte anbietet: je offenem Release einplanen, verschieben oder zusätzlich einplanen. */
const menuItems = computed(() => {
  const menu = view.menu
  if (!menu) return []
  const targets = planning.openReleases.value.filter((release) =>
    planning.accepts(release.version, { ...menu.entry, ...(menu.from ? { from: menu.from } : {}) })
  )
  const items = targets.map((release) => ({
    label: menu.from ? t.moveTo(release.version) : `${t.planIn} ${release.version}`,
    run: () => planning.drop(release.version, { ...menu.entry, ...(menu.from ? { from: menu.from } : {}) })
  }))
  if (!menu.from) return items
  return [
    ...items,
    ...targets.map((release) => ({ label: t.alsoIn(release.version), run: () => planning.add(release.version, menu.entry) })),
    { label: t.removeFromRelease, run: () => planning.remove(menu.from ?? '', menu.entry) }
  ]
})

function choose(run: () => void): void {
  run()
  view.menu = undefined
}

function discard(): void {
  planning.discard()
  record('discard', {})
}
</script>

<template>
  <div class="planning">
    <div v-if="none" class="empty">
      <AppIcon name="layers" />
      <h2>{{ t.empty.title }}</h2>
      <p class="folder">{{ t.empty.folder }}</p>
      <button type="button" class="button primary" @click="view.dialog = { kind: 'release' }">{{ t.newRelease }}</button>
    </div>

    <template v-else>
      <div class="surface">
        <BacklogBaum />
        <div v-if="!view.closed" class="lanes-side">
          <ul v-if="invalid.length" class="invalid-files">
            <li v-for="release in invalid" :key="release.file">
              <AppIcon name="warning" />
              <span class="file">{{ release.file }}</span>
              <span class="reason">{{ release.invalid ? t.invalid[release.invalid] : '' }}</span>
              <button type="button" class="text-button">{{ t.openFile }}</button>
            </li>
          </ul>
          <div class="lanes">
            <ReleaseBahn v-for="release in planning.openReleases.value" :key="release.version" :release="release" />
          </div>
        </div>

        <section v-else class="closed" :aria-label="t.lists.closed">
          <table v-if="closed.length">
            <thead>
              <tr>
                <th>{{ t.release.version }}</th>
                <th>{{ t.release.name }}</th>
                <th>{{ t.release.statusLabel }}</th>
                <th>{{ t.release.released }}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="release in closed" :key="release.version">
                <td>
                  <button type="button" class="text-button version" @click="view.page = release.version">{{ release.version }}</button>
                </td>
                <td>{{ release.name }}</td>
                <td>{{ t.status[release.status] }}</td>
                <td class="number">{{ release.released ? date(release.released) : '' }}</td>
                <td class="what">{{ release.status === 'released' ? t.shipped(release.shipped ?? 0) : '' }}</td>
              </tr>
            </tbody>
          </table>
          <p v-else class="none">{{ t.lists.closed }}: 0</p>
        </section>
      </div>

      <div v-if="planning.changeCount.value" class="pending" role="status">
        <strong>{{ t.changes(planning.changeCount.value) }}</strong>
        <span class="files">{{ t.diff.files(planning.diffs.value.length) }}</span>
        <span class="spacer"></span>
        <button type="button" class="button quiet" @click="discard">{{ t.discard }}</button>
        <button type="button" class="button primary" @click="view.dialog = { kind: 'diff' }">{{ t.save }}</button>
      </div>
    </template>

    <template v-if="view.menu">
      <div class="menu-shield" @click="view.menu = undefined" @contextmenu.prevent="view.menu = undefined"></div>
      <div class="popup-menu" role="menu" :style="{ top: `${view.menu.y}px`, left: `${view.menu.x}px` }">
        <button v-for="item in menuItems" :key="item.label" type="button" class="menu-item" role="menuitem" @click="choose(item.run)">
          {{ item.label }}
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.planning {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  padding: 0 var(--page-inline) 16px;
}

.surface {
  display: flex;
  flex: 1;
  gap: 12px;
  min-height: 0;
}

.lanes {
  display: flex;
  flex: 1;
  gap: 12px;
  min-width: 0;
  min-height: 0;
  padding-bottom: 4px;
  overflow-x: auto;
}

.lanes-side {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  min-height: 0;
}

.invalid-files {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 8px 12px;
  list-style: none;
  font-size: var(--text-m);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.invalid-files li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
}

.invalid-files .ui-icon {
  width: 14px;
  height: 14px;
  color: var(--muted);
}

.invalid-files .file {
  font-family: var(--mono);
  font-size: var(--text-s);
}

.invalid-files .reason {
  flex: 1;
}

.invalid-files .text-button {
  color: var(--accent);
}

.closed {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
}

.closed table {
  width: 100%;
  font-size: var(--text-m);
  border-collapse: collapse;
}

.closed th {
  padding: 10px 14px 8px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
  text-align: left;
  border-bottom: 1px solid var(--line);
}

.closed td {
  padding: 9px 14px;
  border-bottom: 1px solid var(--line);
}

.closed tr:last-child td {
  border-bottom: 0;
}

.closed .version {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.closed .number,
.closed .what {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.closed .none {
  margin: 16px;
  color: var(--hidden);
}

/* Die gesammelten Änderungen: ruhig am Fuß der Fläche, der eine helle Knopf dieser Ansicht. */
.pending {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 10px;
  padding: 8px 8px 8px 14px;
  background: var(--accent-bg);
  border: 1px solid var(--line-accent);
  border-radius: var(--radius-l);
}

.pending strong {
  font-size: var(--text-base);
  font-variant-numeric: tabular-nums;
}

.pending .files {
  color: var(--muted);
  font-size: var(--text-m);
}

.spacer {
  flex: 1;
}

.empty {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--muted);
}

.empty > .ui-icon {
  width: 28px;
  height: 28px;
  color: var(--hidden);
}

.empty h2 {
  margin: 0;
  color: var(--text);
  font-size: var(--text-l);
}

.empty .folder {
  margin: 0 0 8px;
  font-family: var(--mono);
  font-size: var(--text-s);
}

.menu-shield {
  position: fixed;
  inset: 0;
  z-index: 20;
}

.popup-menu {
  position: fixed;
  z-index: 21;
  transform: translateX(-100%);
}

.popup-menu .menu-item {
  display: flex;
  padding: 0 10px;
  font-size: var(--text-m);
  cursor: pointer;
}
</style>
