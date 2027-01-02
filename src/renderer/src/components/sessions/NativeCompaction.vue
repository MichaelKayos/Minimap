<script setup lang="ts">
/**
 * Native Verdichtung in der Kontextanzeige (M15, Ticket 71; D41, Clickdummy Weg 09). „Verdichten“ nur
 * bei nachgewiesener Fähigkeit und zulässigem Zustand, sonst die Sperre als Wort; die Fortsetzung in
 * einem neuen Chat (Slot) steht immer daneben. Das Protokoll kommt aus dem Hauptprozess und übersteht
 * den Neustart. Ein Klick sendet genau einen Auftrag; nichts wird wiederholt.
 */
import { computed, ref, shallowRef, watch } from 'vue'
import type { NativeCapabilities } from '../../../../shared/sessions/native-provider'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { compactionBlock, type CompactionLog } from '../../../../shared/sessions/native-compaction'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { compactionLine, compactionStatus, recentCompactions } from '../../sessions/native-compaction-view'
import { formatTime } from '../../util/format'
import { useNativeChatStore } from '../../stores/native-chat'

const props = defineProps<{
  snapshot: NativeSnapshot
  capabilities?: NativeCapabilities | undefined
  observing?: boolean
  viewOnly?: boolean
}>()
const messages = useMessages()
const t = computed(() => messages.value.nativeCompaction)
const chat = useNativeChatStore()
const log = shallowRef<CompactionLog>([])
const busy = ref(false)
const failed = ref(false)

async function load() {
  // Ein unlesbares Protokoll lässt das bisherige stehen; die Sperre prüft der Hauptprozess ohnehin.
  const read = await api.native.compactions(props.snapshot.sessionId).catch(() => undefined)
  if (read && 'value' in read) log.value = read.value
}
// Eine Verdichtung leert die Messung, eine Folgemessung setzt sie, ein Lauf endet: dann neu lesen.
// Solange ein Auftrag offen ist, nach jedem Ereignis: Sein Abschluss ändert sonst nichts Sichtbares.
const pendingSequence = () => (log.value.some((entry) => entry.state === 'requested') ? props.snapshot.sequence : -1)
watch(
  [() => props.snapshot.sessionId, () => props.snapshot.phase, () => props.snapshot.contextUsage, pendingSequence],
  load,
  {
    immediate: true
  }
)
const block = computed(() =>
  compactionBlock({
    snapshot: props.snapshot,
    capabilities: props.capabilities,
    observing: props.observing === true,
    log: log.value
  })
)
const status = computed(() => compactionStatus(block.value, t.value))
const lines = computed(() => recentCompactions(log.value).map((item) => compactionLine(item, t.value, formatTime)))

async function compact(action: 'compact' | 'compactAgain' | 'compactionDone' = 'compact') {
  if (busy.value || (action === 'compact' ? block.value : block.value !== 'unclear')) return
  busy.value = true
  failed.value = false
  try {
    const reply = await chat[action](props.snapshot.sessionId)
    if ('value' in reply) log.value = reply.value
    else {
      failed.value = true
      await load()
    }
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <section class="compaction">
    <p v-if="status" class="status" role="status">{{ status }}</p>
    <p v-if="failed" class="status" role="alert">{{ t.failed }}</p>
    <ol v-if="lines.length" class="log" :aria-label="t.log">
      <li v-for="(line, index) in lines" :key="index">{{ line }}</li>
    </ol>
    <div class="context-actions">
      <slot />
      <template v-if="block === 'unclear' && !viewOnly">
        <button type="button" class="button unclear-again" :disabled="busy" @click="compact('compactAgain')">
          {{ t.again }}
        </button>
        <button type="button" class="button unclear-done" :disabled="busy" @click="compact('compactionDone')">
          {{ t.markDone }}
        </button>
      </template>
      <button
        type="button"
        class="button compact"
        :disabled="!!block || viewOnly || busy"
        :aria-busy="busy || undefined"
        @click="compact()"
      >
        {{ t.action }}
      </button>
    </div>
  </section>
</template>
<style scoped>
.compaction {
  margin-top: 12px;
  font-size: var(--text-m);
}
.status {
  margin: 0 0 6px;
  color: var(--composer-label);
  font-size: var(--text-s);
}
.log {
  list-style: none;
  margin: 0 0 6px;
  padding: 0;
  color: var(--composer-label);
  font-size: var(--text-s);
  user-select: text;
}
.context-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.compact {
  font-size: var(--text-m);
}
</style>
