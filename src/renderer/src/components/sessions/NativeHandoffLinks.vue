<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import type { Session } from '../../../../shared/session'
import type { SessionId } from '../../../../shared/brands'
import type { Destination } from '../../../../shared/sessions/native-handoff'
import { providerLabel } from '../../sessions/session-identity'
import { api } from '../../app/api'
import { useNativeHandoffStore } from '../../stores/native-handoff'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ links: Destination[]; sessionId: SessionId }>()
const emit = defineEmits<{ close: [] }>()
const store = useNativeHandoffStore()
const messages = useMessages()
const t = computed(() => messages.value.nativeHandoff)
const loaded = shallowRef<Session[]>([])
const filter = ref('')
const busy = ref(false)
const failed = ref(false)
const limit = ref(15)
const matches = computed(() =>
  loaded.value.filter((item) =>
    [item.title, item.providerId, item.cwd, item.lastMessage]
      .join(' ')
      .toLowerCase()
      .includes(filter.value.toLowerCase())
  )
)
const summary = (row: Session | Destination) => providerLabel(row, messages.value.providerSettings) + ' · ' + row.cwd
async function go(action: () => Promise<boolean>) {
  if (busy.value) return
  busy.value = true
  try {
    if (await action()) emit('close')
    else failed.value = true
  } catch {
    failed.value = true
  } finally {
    busy.value = false
  }
}
onMounted(async () => {
  try {
    const result = await api.native.overview()
    loaded.value = result.sessions.filter((row) => row.kind === 'native' && row.id !== props.sessionId)
  } catch {
    failed.value = true
  }
})
</script>
<template>
  <div>
    <details v-if="links.length" open>
      <summary>{{ t.links }} ({{ links.length }})</summary>
      <div v-for="row in links" :key="row.id" class="row">
        <span class="truncate" :title="summary(row)">{{ row.name }}<small>{{ summary(row) }}</small></span>
        <button type="button" class="button quiet small" :disabled="busy" @click="go(() => store.open(row))">
          {{ t.open }}
        </button>
      </div>
    </details>
    <details v-if="loaded.length">
      <summary>{{ t.history }} ({{ loaded.length }})</summary>
      <input type="search" v-model="filter" :aria-label="t.filter" :placeholder="t.filter" />
      <div v-for="row in matches.slice(0, limit)" :key="row.id" class="row">
        <span class="truncate" :title="summary(row)"
          >{{ row.title || t.unknown }}<small>{{ summary(row) }}</small></span
        >
        <button type="button" class="button quiet small" :disabled="busy" @click="go(() => store.openChat(row.id))">
          {{ t.open }}
        </button>
        <button
          v-if="row.location === 'nowhere'"
          type="button"
          class="button quiet small"
          :disabled="busy"
          @click="go(() => store.openChat(row.id, true))"
        >
          {{ t.resume }}
        </button>
      </div>
      <button v-if="limit < matches.length" class="button quiet small" type="button" @click="limit += 15">
        {{ t.more }}
      </button>
    </details>
    <p role="alert" v-if="failed">{{ t.unavailable }}</p>
  </div>
</template>
<style scoped>
details {
  padding: 7px 0;
  border-top: 1px solid var(--line);
  max-height: 22vh;
  overflow: auto;
}
summary {
  cursor: pointer;
}
input {
  width: 100%;
  margin-top: 5px;
}
.row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
}
span {
  flex: 1;
}
small {
  display: block;
  color: var(--muted);
}
</style>
