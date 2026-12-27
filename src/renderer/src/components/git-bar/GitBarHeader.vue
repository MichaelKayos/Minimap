<script setup lang="ts">
/**
 * Der Kopf der Git-Leiste (git/06): Branch (oder „HEAD losgelöst“), voraus und
 * zurück wie in der Statusleiste, darunter der Upstream und „gleichauf“, und ✕.
 * Platz für Knöpfe rechts (`actions`, später Fetch, Pull, Push) und für den
 * Namen als Knopf (`branch`, später die Liste der Branches).
 */
import { useDrawerStore } from '../../stores/drawer'
import { computed, nextTick, watch, useTemplateRef } from 'vue'
import type { WorkingState } from '../../../../shared/git/working-changes'
import { useMessages } from '../../composables/use-i18n'
import { appShortcut as shortcut } from '../../app/shortcut'
import { shortHash } from '../../git-bar/commit-labels'
import { formatFetchedStand } from '../../git-bar/sync-rules'
import { useGitCheckoutStore } from '../../stores/git-checkout'
import { useGitSyncStore } from '../../stores/git-sync'
import { formatTime } from '../../util/format'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ state: WorkingState | undefined }>()
const emit = defineEmits<{ close: [] }>()

const t = useMessages()
const drawer = useDrawerStore()
const closeButton = useTemplateRef<HTMLButtonElement>('closeButton')
// Erst nach dem Einblenden der gemeinsamen Seitenleiste kann ihr Knopf Fokus annehmen.
watch(
  () => drawer.rightDrawerVisible,
  async (visible) => {
    if (!visible) return
    await nextTick()
    const button = closeButton.value
    if (!drawer.rightDrawerVisible || !button || button.closest('.git-bar')?.contains(document.activeElement)) return
    button.focus({ preventScroll: true })
  },
  { immediate: true, flush: 'post' }
)
const checkout = useGitCheckoutStore()
const sync = useGitSyncStore()
const name = computed(() => {
  const state = props.state
  if (!state) return undefined
  return state.branch ?? (state.head ? shortHash(state.head) : 'HEAD')
})
const ahead = computed(() => checkout.checkout?.ahead ?? 0)
const behind = computed(() => checkout.checkout?.behind ?? 0)
const even = computed(() => !!props.state?.upstream && ahead.value === 0 && behind.value === 0)
const fetchedText = computed(() => formatFetchedStand(sync.fetchedAt))
const fetchedTitle = computed(() => (sync.fetchedAt === null ? undefined : formatTime(sync.fetchedAt)))
const subParts = computed(() => {
  const state = props.state
  if (!state) return undefined
  if (!state.branch) return [{ text: t.value.gitBar.detached, mono: false, fetched: false }]
  const parts: { text: string; mono: boolean; fetched: boolean; title?: string | undefined }[] = []
  if (state.upstream) {
    parts.push({ text: state.upstream, mono: true, fetched: false, title: state.upstream })
    if (even.value) parts.push({ text: t.value.gitBar.even, mono: false, fetched: false })
  } else {
    parts.push({ text: t.value.gitBar.noUpstream, mono: false, fetched: false })
  }
  parts.push({ text: fetchedText.value, mono: false, fetched: true, title: fetchedTitle.value ?? fetchedText.value })
  return parts
})
</script>

<template>
  <header class="git-head">
    <div class="head-line">
      <AppIcon name="branch" />
      <slot name="branch" :label="name">
        <span v-if="name" class="branch-name truncate" :title="name">{{ name }}</span>
        <span v-else class="branch-name">{{ t.gitBar.label }}</span>
      </slot>
      <span class="sync">
        <span v-if="ahead" data-kind="ahead" :title="t.gitBar.ahead(ahead)" :aria-label="t.gitBar.ahead(ahead)"
          >↑{{ ahead }}</span
        >
        <span v-if="behind" data-kind="behind" :title="t.gitBar.behind(behind)" :aria-label="t.gitBar.behind(behind)"
          >↓{{ behind }}</span
        >
      </span>
      <span class="spacer"></span>
      <slot name="actions"></slot>
      <button
        type="button"
        ref="closeButton"
        class="icon-button close"
        :aria-label="t.gitBar.close"
        :title="shortcut.titled(t.gitBar.close, 'git-bar-toggle')"
        @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </div>
    <p v-if="subParts" class="sub">
      <template v-for="(part, at) in subParts" :key="at">
        <span v-if="at > 0" class="sep" :class="{ 'fetch-separator': part.fetched }" aria-hidden="true">·</span>
        <span :class="{ 'mono truncate': part.mono, fetched: part.fetched }" :title="part.title">{{ part.text }}</span>
      </template>
    </p>
  </header>
</template>

<style scoped>
.git-head {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: 1px;
  flex-shrink: 0;
  padding: 9px 8px 10px 16px;
  border-bottom: 1px solid var(--line);
}

.head-line {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  min-height: 28px;
}

.head-line > .ui-icon {
  width: 14px;
  height: 14px;
  color: var(--hidden);
}

.branch-name {
  flex: 0 1 auto;
  min-width: 0;
  font: 600 var(--text-m) var(--mono);
}

.sync {
  display: flex;
  flex: none;
  gap: 8px;
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

/* Wie in der Statusleiste: Stufentöne, keine Statusfarbe. */
.sync [data-kind='ahead'] {
  color: var(--stage-teal);
}

.sync [data-kind='behind'] {
  color: var(--stage-orchid);
}

.spacer {
  flex: 1;
}

.sub {
  display: flex;
  flex-wrap: wrap;
  row-gap: 2px;
  min-width: 0;
  margin: 0;
  padding-left: 20px;
  color: var(--hidden);
  font-size: var(--text-s);
  white-space: nowrap;
}

.mono {
  min-width: 0;
  font-family: var(--mono);
}

.sub > span {
  max-width: 100%;
}
@container (max-width: 325px) {
  .fetch-separator {
    display: none;
  }
  .sub .fetched {
    flex-basis: 100%;
  }
}
.sub .fetched {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sep {
  margin-inline: 6px;
}
@container (max-width: 230px) {
  .head-line {
    display: grid;
    grid-template-columns: 14px minmax(0, 1fr) auto 28px;
    row-gap: 2px;
  }
  .head-line .spacer {
    display: none;
  }
  .head-line .close {
    grid-column: 4;
    grid-row: 1;
  }
  .head-line :deep(.sync-actions) {
    grid-column: 2/-1;
    grid-row: 2;
    justify-self: end;
  }
}
</style>
