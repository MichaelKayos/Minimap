<script setup lang="ts">
/**
 * Die Liste der Zugriffe mit „Beenden“ je Eintrag (agenten-zugriff/17, Spec „Sichtbar und widerrufbar“): dieselbe im
 * Feld der Statusleiste (`AccessStatus.vue`) und im Abschnitt *Zugriff* der Einstellungen (`AccessSettings.vue`).
 * Höchste Stufe zuerst; feste Höhe, die rollt. „Beenden“ ist im Feld der Statusleiste klein (`compact`), in den
 * Einstellungen so groß wie „Widerrufen“ der Client-Tokens darunter.
 */
import { computed } from 'vue'
import type { WindowGrant } from '../../../../shared/agent-api/access-overview'
import { holderKey } from '../../../../shared/agent-api/caller'
import { doingWord, grantMeta, shownGrants } from '../../agent-access/access-view'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{
  grants: readonly WindowGrant[]
  folder: string
  now: number
  compact?: boolean
  /** Warum „Beenden“ oder eine Vorab-Freigabe nicht ging; der nächste Erfolg nimmt den Satz weg. */
  failure?: string | undefined
}>()
const emit = defineEmits<{ end: [grant: WindowGrant] }>()

const t = useMessages()
const rows = computed(() =>
  shownGrants(props.grants).map((grant) => ({
    grant,
    key: holderKey(grant.holder),
    word: doingWord(grant),
    meta: grantMeta(grant, props.folder, props.now)
  }))
)
</script>

<template>
  <ul v-if="rows.length" class="access-list" data-access-list>
    <li v-for="row in rows" :key="row.key" :data-level="row.grant.level">
      <span class="access-text">
        <span class="access-word">{{ row.word }}</span>
        <span class="access-meta">{{ row.meta }}</span>
      </span>
      <button type="button" class="button quiet" :class="{ small: compact }" @click="emit('end', row.grant)">
        {{ t.agentAccess.list.end }}
      </button>
    </li>
  </ul>
  <p v-else class="settings-empty access-none">{{ t.agentAccess.list.none }}</p>
  <p v-if="failure" class="access-failure" role="status">{{ failure }}</p>
</template>

<style scoped>
.access-list {
  display: grid;
  max-height: 260px;
  margin: 0;
  padding: 0;
  overflow: auto;
  list-style: none;
}

.access-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 0;
}

.access-list li + li {
  border-top: 1px solid var(--line);
}

.access-text {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.access-word {
  color: var(--text);
  overflow-wrap: anywhere;
}

.access-list li[data-level='control'] .access-word {
  font-weight: 600;
}

.access-meta {
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.access-none {
  margin: 0;
  color: var(--muted);
}

.access-failure {
  margin: 6px 0 0;
  color: var(--text);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.access-list .button {
  flex: none;
}
</style>
