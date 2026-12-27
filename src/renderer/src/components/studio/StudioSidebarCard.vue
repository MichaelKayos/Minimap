<script setup lang="ts">
/**
 * Die rechte Seitenleiste im Studio, wenn sie die Session des aktiven Tabs nicht
 * zeigt (design-studio/16, Q9, N13, wie im Clickdummy): Steht die Session als
 * Feld (oder in einem anderen Fenster), nennt sie Name und Status mit „Im Feld
 * öffnen“; hat der Prototyp keine Session, „Session zuordnen …“ und „Neue Session …“.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { sessionStatusWord, titleOf } from '../../sessions/status'
import { useStudioStore } from '../../stores/studio'
import { useStudioSidebarStore } from '../../stores/studio-sidebar'

const t = useMessages()
const studio = useStudioStore()
const studioSidebar = useStudioSidebarStore()
const card = computed(() => studioSidebar.card)
</script>

<template>
  <div v-if="card" class="studio-sidebar-card">
    <template v-if="card.kind === 'in-pane'">
      <strong class="truncate" :title="titleOf(card.session)">{{ titleOf(card.session) }}</strong>
      <span class="muted">{{ sessionStatusWord(card.session.status) }}</span>
      <div class="actions">
        <button type="button" class="button open-in-pane" @click="studioSidebar.openInPane()">
          {{ t.studio.sidebar.openInPane }}
        </button>
      </div>
    </template>
    <template v-else>
      <strong>{{ t.studio.sidebar.noSession }}</strong>
      <span class="muted truncate" :title="card.name">{{ card.name }}</span>
      <div class="actions">
        <button type="button" class="button assign" @click="studio.showAssign(card.prototypeId)">
          {{ t.studio.menu.assign }}
        </button>
        <button type="button" class="button new-session" @click="studio.newSessionFor(card.prototypeId)">
          {{ t.studio.menu.newSession }}
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.studio-sidebar-card {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 0;
  padding: 20px;
  text-align: center;
}

.studio-sidebar-card > strong {
  max-width: 100%;
  font-size: var(--text-m);
}

.muted {
  max-width: 100%;
  color: var(--muted);
  font-size: var(--text-s);
}

.actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: min(220px, 100%);
}
</style>
