<script setup lang="ts">
/**
 * Die Zeile „Prüftab“ am letzten Auftrag (design-studio/20, N15, Clickdummy
 * C08): aktiv mit Umfang und Ende, „Zum Prüftab“ und „Widerrufen“; beendet
 * mit dem Grund und „Neu freigeben …“; ohne Freigabe „Prüftab freigeben …“.
 * Ohne Fähigkeit steht der Grund als Wort, für eine fremd gestartete Session mit
 * „Neue Session …“.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useStudioStore } from '../../stores/studio'
import { useStudioCheckStore } from '../../stores/studio-check'
import { useStudioHandoffsStore } from '../../stores/studio-handoffs'
import StudioCheckDialog from './StudioCheckDialog.vue'
import StudioCheckRelease from './StudioCheckRelease.vue'

const t = useMessages()
const check = useStudioCheckStore()
const handoffs = useStudioHandoffsStore()
const studio = useStudioStore()

const words = computed(() => t.value.studio.check)
const until = computed(() => {
  const at = check.current?.expiresAt
  return at === undefined ? '' : new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
})

function newSession(): void {
  const id = handoffs.prototype?.id
  if (id) studio.newSessionFor(id)
}
</script>

<template>
  <div v-if="check.capability" class="check-line" data-check-line>
    <span class="label">{{ words.tab }}</span>
    <template v-if="!check.capability.on">
      <span class="word" data-check-off>{{ words.off }} · {{ words.offReasons[check.capability.reason] }}</span>
      <span class="grow" />
      <button
        v-if="check.capability.reason === 'not-studio-started'"
        type="button"
        class="button"
        data-check-new-session
        @click="newSession"
      >
        {{ words.newSession }}
      </button>
    </template>
    <template v-else-if="check.current?.state === 'active'">
      <span class="word strong" data-check-state="active">{{ words.active }}</span>
      <span>{{ words.scope[check.current.scope] }}</span>
      <span>{{ words.until(until) }}</span>
      <span class="grow" />
      <button type="button" class="button" @click="check.show()">{{ words.show }}</button>
      <button type="button" class="button danger" data-check-revoke @click="check.revoke()">{{ words.revoke }}</button>
    </template>
    <StudioCheckRelease v-else />
    <StudioCheckDialog v-if="check.dialogOpen" />
  </div>
</template>

<style scoped>
.check-line {
  display: flex;
  flex-basis: 100%;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  color: var(--muted);
}

.label {
  color: var(--text);
}

.word.strong {
  color: var(--text);
  font-weight: 600;
}

.grow {
  flex: 1;
}
</style>
