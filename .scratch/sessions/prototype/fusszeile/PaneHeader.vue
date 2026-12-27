<script setup lang="ts">
/**
 * Entwurf: die Kopfzeile eines Feldes in einer Zeile. Titel, Status als Wort und rechts die Knöpfe;
 * alle übrigen Angaben stehen in der Fußzeile (PaneFooter.vue). Zieht beim Bau in SessionHeader.vue.
 */
import { computed } from 'vue'
import type { SessionStatus } from '@src/shared/session'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { sessionStatusWord, statusClass, statusHint } from '@src/renderer/src/sessions/status'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'

const props = defineProps<{
  title: string
  status: SessionStatus
  active?: boolean
  starting?: boolean
}>()

const t = useMessages()
const statusText = computed(() => (props.starting ? t.value.environment.common.starting : sessionStatusWord(props.status)))
</script>

<template>
  <header class="pane-header" :class="[statusClass(status), { 'active-pane': active }]">
    <h1 class="title" :title="title">
      <AppIcon name="terminal" class="small title-icon" />
      <bdi class="truncate">{{ title }}</bdi>
    </h1>
    <span class="status-label status-word" :title="statusHint(status)">
      <span v-if="starting" class="spinner small" aria-hidden="true"></span>
      <span v-else class="status-dot" aria-hidden="true"></span>{{ statusText }}
    </span>
    <div class="actions">
      <button type="button" class="button quiet square split" :aria-label="t.environment.split.beside" :disabled="starting">
        <AppIcon name="split" />
      </button>
      <button type="button" class="button quiet square maximize" :aria-label="t.environment.pane.maximize">
        <AppIcon name="expand" />
      </button>
      <button type="button" class="button quiet square" :aria-label="t.environment.pane.more" :disabled="starting">
        <AppIcon name="more" />
      </button>
      <button type="button" class="button quiet square" :aria-label="t.environment.sessionHeader.closePane">
        <AppIcon name="close" />
      </button>
    </div>
  </header>
</template>

<style scoped>
.pane-header {
  box-sizing: border-box;
  display: flex;
  flex: 0 0 40px;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding-inline: 12px 6px;
  border-bottom: 1px solid var(--line);
  background: var(--sidebar);
  container-type: inline-size;
}

.pane-header.active-pane {
  background: var(--accent-bg);
  box-shadow: inset 0 2px var(--accent);
}

.title {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin: 0;
  font-size: var(--text-base);
  font-weight: 670;
  line-height: 1.3;
}

.title-icon {
  flex: none;
  color: var(--muted);
}

.status-word {
  flex: none;
  color: var(--status-color, var(--muted));
  font-size: var(--text-s);
  white-space: nowrap;
}

.actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 2px;
  margin-inline-start: auto;
}

.actions .button {
  min-width: 28px;
  min-height: 28px;
  padding: 3px 6px;
}

@container (max-width: 330px) {
  .actions .split,
  .actions .maximize {
    display: none;
  }
}
</style>
