<script setup lang="ts">
/**
 * Die Tableiste des Studios (design-studio/09, Konzept §4): Pfeile, Home und End
 * wandern bei Fokus auf einem Tab, Enter aktiviert; Schließen fokussiert den
 * Nachbarn oder „Neuer Tab“. Ein neunter Tab steht als Wort da (S14).
 */
import { nextTick, useTemplateRef } from 'vue'
import { addressOf } from '../../../../shared/browser'
import { tabKeyTarget, type BrowserTab } from '../../browser/tabs'
import { useMessages } from '../../composables/use-i18n'
import { useBrowserTabsStore } from '../../stores/browser-tabs'
import { useStudioStore } from '../../stores/studio'
import AppIcon from '../ui/AppIcon.vue'

const emit = defineEmits<{ newTab: [] }>()
const store = useBrowserTabsStore()
const studio = useStudioStore()
const t = useMessages()
const bar = useTemplateRef('bar')
const newTabButton = useTemplateRef('newTabButton')

/** Ohne Titel der Seite trägt ein Prototyp-Tab den Namen des Prototyps, etwa die Musterseite eines Designsystems. */
const recordName = (tab: BrowserTab): string | undefined =>
  tab.prototypeId === undefined ? undefined : studio.prototypes.find((entry) => entry.id === tab.prototypeId)?.name

const labelOf = (tab: BrowserTab): string =>
  tab.guest?.title || recordName(tab) || (tab.source ? addressOf(tab.source) : t.value.browser.untitled)

function focusTab(id: string): void {
  bar.value?.querySelector<HTMLElement>(`[data-tab="${id}"]`)?.focus()
}

function onKey(event: KeyboardEvent, index: number): void {
  const tab = store.tabs[index]
  if (!tab) return
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    void store.activate(tab.id)
    return
  }
  const target = tabKeyTarget(event.key, index, store.tabs.length)
  const next = target === undefined ? undefined : store.tabs[target]
  if (!next) return
  event.preventDefault()
  focusTab(next.id)
}

async function close(id: string): Promise<void> {
  const next = await store.closeTab(id)
  await nextTick()
  if (next === 'new-tab') newTabButton.value?.focus()
  else focusTab(next)
}
</script>

<template>
  <div ref="bar" class="tabbar" role="tablist" :aria-label="t.browser.tabs">
    <div
      v-for="(tab, index) in store.tabs"
      :key="tab.id"
      class="btab"
      role="tab"
      :data-tab="tab.id"
      :aria-selected="tab.id === store.activeId"
      :tabindex="tab.id === store.activeId ? 0 : -1"
      :title="labelOf(tab)"
      @click="store.activate(tab.id)"
      @keydown="onKey($event, index)"
    >
      <span class="label">{{ labelOf(tab) }}</span>
      <span v-if="tab.check" class="state" data-check-tab>{{ t.browser.checkTab }}</span>
      <span v-if="tab.guest?.loading" class="state">{{ t.browser.loading }}</span>
      <button type="button" class="icon-button" :aria-label="t.browser.closeTab" @click.stop="close(tab.id)">
        <AppIcon name="close" />
      </button>
    </div>
    <button
      ref="newTabButton"
      type="button"
      class="icon-button new-tab"
      :aria-label="t.browser.newTab"
      @click="emit('newTab')"
    >
      <AppIcon name="plus" />
    </button>
    <span v-if="store.limited" class="limit" role="status">{{ t.browser.limit }}</span>
  </div>
</template>

<style scoped>
.tabbar {
  display: flex;
  flex: none;
  align-items: flex-end;
  gap: 2px;
  height: 38px;
  padding: 0 8px;
  overflow: auto hidden;
  background: var(--sidebar);
  border-bottom: 1px solid var(--line);
}

.btab {
  position: relative;
  display: flex;
  flex: 0 1 200px;
  align-items: center;
  gap: 4px;
  min-width: 96px;
  height: 32px;
  padding: 0 4px 0 10px;
  color: var(--muted);
  border: 1px solid transparent;
  border-bottom: 0;
  border-radius: var(--radius-m) var(--radius-m) 0 0;
  font-size: var(--text-m);
  cursor: pointer;
}

.btab:hover {
  color: var(--text);
  background: var(--hover);
}

.btab:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.btab[aria-selected='true'] {
  height: 33px;
  margin-bottom: -1px;
  color: var(--text);
  background: var(--base);
  border-color: var(--line);
}

.label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-align: start;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.state,
.limit {
  flex: none;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}

.limit {
  align-self: center;
  margin-inline-start: 4px;
}

.btab .icon-button {
  width: 22px;
  height: 22px;
}

.new-tab {
  flex: none;
  align-self: center;
  width: 28px;
  height: 28px;
}
</style>
