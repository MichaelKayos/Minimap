<script setup lang="ts">
/**
 * Das Commit-Feld fest am unteren Rand der Git-Leiste (git-integration/05,
 * I10, I17, Anordnung C): die Nachricht, darunter „Commit (n)“ und der Pfeil
 * mit „Commit & Push“ und „Letzten Commit ändern (Amend)“ (Register:
 * `git-commit-commands.ts`). Mod+Enter in der Nachricht committet. Was nicht
 * gelang, steht als Wort darunter. Rechts oben im Feld der Nachricht bleibt
 * Platz für den Vorschlag (Ticket 07).
 */
import { computed, nextTick, ref, useId, watch } from 'vue'
import { acceleratorOf, ariaKeys, keyLabel, matchesKeys } from '../../../../shared/command-keys'
import { menuEntries } from '../../../../shared/commands'
import { gitCommitMenuCommands, type GitCommitMenuCommandId } from '../../../../shared/git-commit-commands'
import type { WorkingState } from '../../../../shared/git/working-changes'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { usePopupMenu } from '../../composables/use-popup-menu'
import { canAmend, canCommit, stagedCount } from '../../git-bar/commit-rules'
import { suggestBlockReason } from '../../git-bar/commit-suggest-rules'
import { useGitCommitStore } from '../../stores/git-commit'
import { useGitCommitSuggestStore } from '../../stores/git-commit-suggest'
import { useStartupStore } from '../../stores/startup'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ state: WorkingState }>()

const t = useMessages()
const commit = useGitCommitStore()
const suggest = useGitCommitSuggestStore()
const startup = useStartupStore()
const menuId = useId()
const commitKeys = gitCommitMenuCommands['git-commit'].keys
const shortcut = ariaKeys(acceleratorOf(commitKeys, api.host.id))

const staged = computed(() => stagedCount(props.state.changes))
const facts = computed(() => ({
  message: commit.message,
  staged: staged.value,
  hasHead: props.state.head !== null,
  busy: commit.busy || suggest.suggesting
}))
const menuState = computed(() => ({
  canCommit: !!props.state.review && canCommit(facts.value),
  canAmend: !!props.state.review && canAmend(facts.value)
}))
const entries = computed(() => menuEntries(gitCommitMenuCommands, t.value, menuState.value, api.host.id))
const suggestBlock = computed(() =>
  suggestBlockReason({
    staged: staged.value,
    claudeBlock: startup.sessionBlock,
    commitBusy: commit.busy,
    suggesting: suggest.suggesting
  })
)
const suggestLabel = computed(() => {
  if (suggest.suggesting) return t.value.gitCommitSuggest.cancelLabel
  const blocked = suggestBlock.value
  return blocked
    ? t.value.gitCommitSuggest.disabled(t.value.gitCommitSuggest.blocked[blocked])
    : t.value.gitCommitSuggest.suggest
})
const failure = computed(() => {
  const now = commit.failure
  if (now?.reason === 'changed-commit') return t.value.gitActions.reasons['changed-commit']
  if (now?.step === 'push') return t.value.gitCommit.pushFailed(t.value.gitActions.reasons[now.reason])
  if (now?.step === 'commit' && now.reason === 'refused') return t.value.gitCommit.refused
  if (now) return t.value.gitCommit.failure(t.value.gitCommit.steps[now.step], t.value.gitActions.reasons[now.reason])
  return suggest.failure ? t.value.gitCommitSuggest.reasons[suggest.failure] : undefined
})
const placeholder = computed(() =>
  suggest.suggesting ? t.value.gitCommitSuggest.suggesting : t.value.gitCommit.message
)
const suggestIcon = computed(() => (suggest.suggesting ? 'close' : 'spark'))
const suggestDisabled = computed(() => suggestBlock.value !== undefined)
const menuControls = computed(() => (open.value ? menuId : undefined))

const textarea = ref<HTMLTextAreaElement>()
const root = ref<HTMLElement>()
const toggle = ref<HTMLButtonElement>()
const items = ref<HTMLButtonElement[]>([])
const popup = usePopupMenu(root, toggle, {
  show: () => void show(true),
  items: () => items.value
})
const { open, hide, onToggleKey, onMenuKey } = popup

function toggleMenu(): void {
  if (open.value) hide(false)
  else void show(false)
}

watch(
  () => commit.busy || suggest.suggesting,
  (now) => now && hide(false)
)

watch(
  () => commit.message,
  () => suggest.clearFailure()
)

async function onSuggestClick(): Promise<void> {
  if (suggest.suggesting) {
    suggest.cancel()
    return
  }
  const ok = await suggest.suggest()
  if (ok) {
    await nextTick()
    textarea.value?.focus()
  }
}

async function show(focusFirst: boolean): Promise<void> {
  open.value = true
  await nextTick()
  if (focusFirst) items.value[0]?.focus()
}

function choose(id: GitCommitMenuCommandId, enabled: boolean): void {
  if (!enabled) return
  hide(true)
  if (id === 'git-commit-push') void commit.commitAndPush(props.state)
  else void commit.commit(props.state.review, { amend: id === 'git-amend' })
}

/** Mod+Enter in der Nachricht: Commit, wenn er geht. */
function onMessageKey(event: KeyboardEvent): void {
  if (!matchesKeys(event, commitKeys, api.host.id)) return
  event.preventDefault()
  if (menuState.value.canCommit) void commit.commit(props.state.review)
}
</script>

<template>
  <div class="commit-dock" role="group" :aria-label="t.gitCommit.field">
    <div class="message">
      <textarea
        ref="textarea"
        v-model="commit.message"
        class="commit-message"
        rows="3"
        :disabled="suggest.suggesting"
        :placeholder="placeholder"
        :aria-label="t.gitCommit.messageLabel"
        :aria-keyshortcuts="shortcut"
        @keydown="onMessageKey"
      ></textarea>
      <button
        type="button"
        class="icon-button suggest"
        :class="{ busy: suggest.suggesting }"
        data-action="suggest-commit"
        :disabled="suggestDisabled"
        :aria-label="suggestLabel"
        :title="suggestLabel"
        @click="onSuggestClick"
      >
        <AppIcon :name="suggestIcon" />
      </button>
    </div>
    <div v-if="suggest.suggesting" class="suggest-status" role="status">
      <span>{{ t.gitCommitSuggest.suggesting }}</span>
      <button type="button" class="suggest-cancel" @click="suggest.cancel()">
        {{ t.gitCommitSuggest.cancel }}
      </button>
    </div>
    <div ref="root" class="commit-actions">
      <button
        type="button"
        class="button primary main"
        data-command="git-commit"
        :disabled="!menuState.canCommit"
        :aria-keyshortcuts="shortcut"
        @click="commit.commit(props.state.review)"
      >
        {{ t.gitCommit.commit(staged) }}
      </button>
      <button
        ref="toggle"
        type="button"
        class="button more"
        :aria-label="t.gitCommit.more"
        :title="t.gitCommit.more"
        aria-haspopup="menu"
        :aria-expanded="open"
        :aria-controls="menuControls"
        @click="toggleMenu"
        @keydown="onToggleKey"
      >
        <AppIcon name="right" class="chevron" />
      </button>
      <div v-if="open" :id="menuId" class="commit-menu" role="menu" @keydown="onMenuKey">
        <template v-for="entry in entries" :key="entry.id">
          <div v-if="entry.separated" class="separator" role="separator"></div>
          <button
            ref="items"
            type="button"
            role="menuitem"
            class="menu-item"
            :aria-disabled="!entry.enabled || undefined"
            :data-command="entry.id"
            @click="choose(entry.id, entry.enabled)"
          >
            <span class="label">{{ entry.label }}</span>
            <kbd v-if="entry.keys" class="keys" aria-hidden="true">{{ keyLabel(entry.keys) }}</kbd>
          </button>
        </template>
      </div>
    </div>
    <p v-if="staged && !state.review" class="limits">{{ t.gitCommit.unavailable }}</p>
    <p v-if="failure" class="commit-failure git-failure" role="status" :title="commit.failure?.gitMessage">
      {{ failure }}
    </p>
  </div>
</template>

<style scoped>
/* Fest am unteren Rand der Leiste (Anordnung C): bleibt bei vielen Änderungen sichtbar. */
.commit-dock {
  display: grid;
  flex-shrink: 0;
  gap: 6px;
  padding: 8px 12px 8px 16px;
  background: var(--sidebar);
  border-top: 1px solid var(--line);
}

.message {
  position: relative;
}

.commit-message {
  display: block;
  box-sizing: border-box;
  width: 100%;
  min-height: 56px;
  padding-right: 34px;
  resize: none;
  font-size: var(--text-m);
  line-height: 1.45;
}

.commit-message:focus {
  border-color: var(--line-accent);
  outline: none;
}

.suggest {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 26px;
  height: 26px;
}

.suggest.busy {
  color: var(--text);
}

.suggest-status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: var(--muted);
  font-size: var(--text-s);
}

.suggest-cancel {
  padding: 0;
  border: 0;
  background: none;
  color: var(--muted);
  font: inherit;
  cursor: pointer;
  text-decoration: underline;
}

.suggest-cancel:hover {
  color: var(--text);
}

/* Zwei Knöpfe als einer, wie „Neues Ticket ▾“ (BoardNewMenu.vue). */
.commit-actions {
  position: relative;
  display: flex;
}

.commit-actions .main {
  flex: 1;
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}

.commit-actions .more {
  width: 34px;
  padding: 0;
  margin-left: -1px;
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
}

.commit-actions .main:focus-visible,
.commit-actions .more:focus-visible {
  position: relative;
  z-index: 1;
}

.chevron {
  width: 13px;
  height: 13px;
  transform: rotate(-90deg);
}

/* Das Feld steht unten: Das Menü öffnet nach oben. */
.commit-menu {
  box-sizing: border-box;
  position: absolute;
  bottom: calc(100% + 4px);
  right: 0;
  z-index: 5;
  display: grid;
  min-width: 100%;
  padding: 4px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  background: var(--surface);
}

.commit-menu .menu-item {
  display: flex;
  gap: 12px;
  padding: 0 10px;
  white-space: nowrap;
}

.separator {
  height: 1px;
  margin: 4px 2px;
  background: var(--line);
}

.menu-item[aria-disabled='true'] {
  color: var(--hidden);
  cursor: default;
}

.menu-item .label {
  flex: 1;
}

.menu-item .keys {
  color: var(--hidden);
  font: var(--text-s) var(--sans);
}

.limits {
  margin: 4px 8px;
  max-width: 32ch;
  white-space: normal;
  font-size: var(--text-s);
}
</style>
