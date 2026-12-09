<script setup lang="ts">
/**
 * Der Umschalter des Ordners in der Titelzeile einer Umgebung (app-rahmen/29):
 * Logo, Ordnername und Git-Branch. Er öffnet die zuletzt geöffneten Ordner,
 * „Ordner öffnen …“ und „Startseite“. Ein anderer Ordner öffnet sich in seinem
 * Fenster; dieses bleibt offen und fragt nichts.
 *
 * Das Menü ist Teil der Oberfläche, kein App-Menü des Systems. Tastatur wie bei
 * den kleinen Menüs im Board: Enter, Leertaste und Pfeil runter öffnen, Pfeile,
 * Pos1 und Ende laufen im Kreis, Esc schließt und gibt den Fokus an den Knopf.
 */
import { storeToRefs } from 'pinia'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import type { Environment, RecentEnvironment } from '../../../shared/environment'
import { api } from '../app/api'
import { appShortcut } from '../app/shortcut'
import { useMessages } from '../composables/use-i18n'
import { usePopupMenu } from '../composables/use-popup-menu'
import { useGitBranchStore } from '../stores/git-branch'
import AppIcon from './AppIcon.vue'
import BrandLogo from './BrandLogo.vue'
import { menuKey, menuToggleKey } from './workflow/menu-keys'

const props = defineProps<{ environment: Environment }>()

const t = useMessages()
const texts = computed(() => t.value.environment.titleBar.folder)
const menuId = useId()
const folderShortcut = appShortcut.command('openFolder')

const store = useGitBranchStore()
const { branch } = storeToRefs(store)
let release: (() => void) | undefined
onMounted(() => {
  release = store.watch()
})
onBeforeUnmount(() => release?.())

const root = ref<HTMLElement>()
const toggle = ref<HTMLButtonElement>()
const menu = ref<HTMLElement>()
const { open, hide } = usePopupMenu(root, toggle)

/** Die zuletzt geöffneten Ordner; der aktuelle steht immer darin. */
const recent = ref<RecentEnvironment[]>([])
const entries = computed(() =>
  recent.value.some((entry) => entry.path === props.environment.path)
    ? recent.value
    : [{ ...props.environment, openedAt: 0 }, ...recent.value]
)

async function load(): Promise<void> {
  try {
    recent.value = await api.environments.recent()
  } catch {
    // Dann zeigt das Menü nur den aktuellen Ordner und die beiden Wege darunter.
    recent.value = []
  }
}

function items(): HTMLElement[] {
  return [...(menu.value?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])]
}

function focusItem(index: number): void {
  items()[index]?.focus()
}

/** Beim Öffnen mit der Tastatur steht der Fokus auf dem aktuellen Ordner. */
async function show(focusMenu: boolean): Promise<void> {
  open.value = true
  await load()
  await nextTick()
  if (!focusMenu || !open.value) return
  const current = items().findIndex((item) => item.getAttribute('aria-checked') === 'true')
  focusItem(Math.max(0, current))
}

function onToggleKey(event: KeyboardEvent): void {
  if (menuToggleKey(event.key) !== 'current') return
  event.preventDefault()
  void show(true)
}

function onMenuKey(event: KeyboardEvent): void {
  const all = items()
  const action = menuKey(
    event,
    all.indexOf(document.activeElement as HTMLElement),
    all.length,
    all.map((item) => item.textContent?.trim() ?? '')
  )
  if (!action) return
  if (action.kind === 'leave') return hide(false)
  event.preventDefault()
  if (action.kind === 'close') {
    event.stopPropagation()
    hide(true)
  } else {
    focusItem(action.index)
  }
}

function openRecent(entry: Environment): void {
  hide(true)
  if (entry.path === props.environment.path) return
  void api.environments.openBeside(entry.path)
}

function chooseFolder(): void {
  hide(true)
  void api.environments.chooseBeside()
}

function showStartPage(): void {
  hide(true)
  void api.app.showStartPage()
}
</script>

<template>
  <div ref="root" class="folder-switcher">
    <button
      ref="toggle"
      type="button"
      class="switch"
      :title="environment.path"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-controls="open ? menuId : undefined"
      @click="open ? hide(false) : show(false)"
      @keydown="onToggleKey"
    >
      <BrandLogo />
      <bdi class="name">{{ environment.name }}</bdi>
      <span v-if="branch" class="branch" :title="texts.branch(branch)">{{ branch }}</span>
      <AppIcon name="right" class="chevron" />
    </button>
    <div v-if="open" :id="menuId" ref="menu" class="menu" role="menu" :aria-label="texts.menu" @keydown="onMenuKey">
      <div class="label" aria-hidden="true">{{ texts.recent }}</div>
      <button
        v-for="entry in entries"
        :key="entry.path"
        type="button"
        class="item"
        role="menuitemradio"
        tabindex="-1"
        :aria-checked="entry.path === environment.path"
        :title="entry.path"
        @click="openRecent(entry)"
      >
        <AppIcon name="check" class="check" :class="{ shown: entry.path === environment.path }" />
        <span class="text">
          <bdi class="entry-name">{{ entry.name }}</bdi>
          <span class="path">{{ entry.path }}</span>
        </span>
      </button>
      <hr />
      <button type="button" class="item" role="menuitem" tabindex="-1" @click="chooseFolder">
        <AppIcon name="folder" class="icon" />
        <span class="text">{{ texts.openFolder }}</span>
        <kbd aria-hidden="true">{{ folderShortcut }}</kbd>
      </button>
      <button type="button" class="item" role="menuitem" tabindex="-1" @click="showStartPage">
        <AppIcon name="back" class="icon" />
        <span class="text">{{ texts.startPage }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.folder-switcher {
  position: relative;
  display: flex;
  flex: 0 1 auto;
  min-width: 0;
}

.switch {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  height: 30px;
  padding: 0 6px;
  color: var(--text);
  font: inherit;
  font-weight: 650;
  letter-spacing: -.01em;
  background: transparent;
  border: 0;
  border-radius: var(--radius-m);
  cursor: pointer;
}

.switch:hover,
.switch[aria-expanded="true"] {
  background: var(--hover);
}

.switch .brand-logo {
  flex: none;
  width: 18px;
  height: 18px;
}

/* Bei Platzmangel kürzt zuerst der Branch (Gewicht 100), dann der Name. */
.name {
  flex: 0 1 auto;
  min-width: 3ch;
  max-width: 28ch;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.branch {
  flex: 0 100 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--hidden);
  font-size: var(--text-s);
  font-weight: 400;
  letter-spacing: 0;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.chevron {
  flex: none;
  width: 14px;
  height: 14px;
  color: var(--hidden);
  transform: rotate(90deg);
}

:global(.inactive) .switch {
  color: var(--muted);
}

.menu {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  min-width: 300px;
  max-width: min(480px, calc(100vw - 16px));
  padding: 5px;
  color: var(--text);
  font-size: var(--text-m);
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  -webkit-app-region: no-drag;
}

.label {
  padding: 6px 10px 4px;
  color: var(--hidden);
  font-size: var(--text-s);
  font-weight: 600;
}

.menu hr {
  margin: 5px 6px;
  border: 0;
  border-top: 1px solid var(--line);
}

.item {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 30px;
  padding: 5px 8px 5px 10px;
  color: inherit;
  font: inherit;
  text-align: left;
  white-space: nowrap;
  background: transparent;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.item:hover,
.item:focus-visible {
  background: var(--hover);
}

.item:focus-visible {
  outline: none;
  box-shadow: inset 0 0 0 1px var(--line-accent);
}

.item .text {
  display: grid;
  flex: 1;
  min-width: 0;
  text-align: left;
}

.item .text > * {
  overflow: hidden;
  text-overflow: ellipsis;
}

.item .path {
  color: var(--hidden);
  font-size: var(--text-s);
}

.item .icon,
.item .check {
  flex: none;
  width: 14px;
  height: 14px;
  color: var(--hidden);
}

.item .check {
  color: var(--accent);
  visibility: hidden;
}

.item .check.shown {
  visibility: visible;
}

.item kbd {
  color: var(--hidden);
  font: var(--text-s)/1 var(--sans);
}

/* Schmales Fenster: ohne Branch. */
@media (max-width: 760px) {
  .branch {
    display: none;
  }
}
</style>
