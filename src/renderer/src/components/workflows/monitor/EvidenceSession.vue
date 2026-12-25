<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { useSessionsStore } from '../../../stores/sessions'
import { useViewOpenStore } from '../../../stores/view-open'
import type { SessionId } from '../../../../../shared/brands'
import { type evidenceAt, knownSession } from '../../../workflows/run-evidence'
defineProps<{ entry: ReturnType<typeof evidenceAt>[number] }>()
const sessions = useSessionsStore()
const viewOpen = useViewOpenStore()
const t = useMessages()
const l = computed(() => t.value.workflows.evidence)
function open(id: SessionId) {
  if (knownSession(sessions.sessions ?? [], id)) void viewOpen.showAlone({ kind: 'session', id, reading: true })
}
</script>
<template>
  <span v-if="!entry.confirmed" class="hint">{{ entry.notSent ? l.notSent : l.noEvidence }}</span>
  <button
    v-if="entry.session"
    class="button quiet"
    type="button"
    :data-run-session="entry.session.id"
    :title="l.open"
    @click="open(entry.session.id)"
  >
    {{ entry.session.title || entry.session.id }} ·
    {{ entry.session.status ? t.status.session[entry.session.status] : l.known }}
  </button>
  <span v-else-if="entry.id">{{ l.unknown }} · {{ entry.id }}</span>
</template>
