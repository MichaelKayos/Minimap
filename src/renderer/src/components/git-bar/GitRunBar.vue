<script setup lang="ts">
/**
 * Zeile unter dem Kopf der Git-Leiste (git-integration/08, I6, I17): zeigt
 * den laufenden sichtbaren Befehl (Fetch, Pull, Push) mit „Abbrechen“ und,
 * sobald Git etwas fragt (`running.open`), das xterm-Terminal darunter.
 * Scheiterte der letzte Lauf, steht der Grund als Wort mit ✕.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { actionTitle, runLabel } from '../../git-bar/sync-rules'
import { useGitActionsStore } from '../../stores/git-actions'
import { useGitSyncStore } from '../../stores/git-sync'
import AppIcon from '../ui/AppIcon.vue'
import GitActionTerminal from './GitActionTerminal.vue'

const t = useMessages()
const actions = useGitActionsStore()
const sync = useGitSyncStore()

const running = computed(() => {
  const now = actions.running
  if (!now) return undefined
  const label = runLabel(now.action)
  return label ? { ...now, ...label } : undefined
})

const failure = computed(() => sync.failure)
const failureText = computed(() => {
  const now = failure.value
  if (!now) return undefined
  const reason = t.value.gitActions.reasons[now.reason]
  return now.commitKept ? `${reason} · ${t.value.gitSync.commitKept}` : reason
})
</script>

<template>
  <template v-if="running">
    <div class="run-line" role="status">
      <span class="what" :title="running.command"> <strong>{{ running.title }}</strong> {{ running.command }} </span>
      <button type="button" class="button quiet small" data-action="cancel" @click="actions.cancel()">
        {{ t.gitSync.cancel }}
      </button>
    </div>
    <GitActionTerminal v-if="running.open" :key="running.requestId" />
  </template>
  <div v-else-if="failure && failureText" class="run-line failed" role="status" :title="failure.gitMessage">
    <span class="what"> <strong>{{ actionTitle(failure.action) }}</strong> {{ failureText }} </span>
    <button
      type="button"
      class="icon-button dismiss"
      :aria-label="t.gitSync.dismiss"
      :title="t.gitSync.dismiss"
      @click="sync.clearFailure()"
    >
      <AppIcon name="close" />
    </button>
  </div>
</template>

<style scoped>
.run-line {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
  margin: 8px 8px 0 14px;
  padding: 4px 4px 4px 10px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  font-size: var(--text-s);
}

.what {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.what strong {
  color: var(--text);
  font-weight: 600;
}

.run-line.failed {
  border-color: var(--red);
}

.run-line.failed .what {
  white-space: normal;
  overflow-wrap: anywhere;
}

.run-line.failed .what strong {
  color: var(--red);
}

.dismiss {
  width: 22px;
  height: 22px;
}

.dismiss :deep(.ui-icon) {
  width: 13px;
  height: 13px;
}
</style>
