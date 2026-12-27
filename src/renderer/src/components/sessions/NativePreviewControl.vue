<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ShieldCheck } from '@lucide/vue'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import type { PreviewState, PreviewRequest } from '../../../../shared/sessions/native-preview'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { useNativePreview } from '../../stores/native-preview'
const props = defineProps<{
  snapshot: NativeSnapshot
  tabId: string
  epoch: number
  state: PreviewState | undefined
  disabled: boolean
}>()
const emit = defineEmits<{ refresh: [] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativePreviewControl)
const preview = useNativePreview()
const scope = ref<'observe' | 'test'>('observe')
const updating = ref(false)
const error = ref(false)
const expanded = ref(false)
const ended = ref(false)
const agent = computed(() => (props.state?.agent?.tabId === props.tabId ? props.state.agent : undefined))
const granting = computed(() => expanded.value && !agent.value)
const blocked = computed(() => props.disabled || updating.value)
const status = computed(() => (agent.value ? t.value.active : ended.value ? t.value.ended : t.value.idle))
const until = computed(() =>
  agent.value
    ? new Intl.DateTimeFormat(currentLocale(), { hour: '2-digit', minute: '2-digit' }).format(agent.value.expiresAt)
    : ''
)
watch(agent, (active, previous) => {
  if (!active && previous) ended.value = true
  if (active) expanded.value = false
})
watch(
  () => props.tabId,
  () => {
    scope.value = 'observe'
    error.value = false
    expanded.value = false
  }
)
async function change(action: PreviewRequest['action']) {
  if (updating.value) return
  updating.value = true
  error.value = false
  try {
    const result = await preview.request(props.snapshot.sessionId, action)
    error.value = !result
  } catch {
    error.value = true
  } finally {
    updating.value = false
    emit('refresh')
  }
}
function approve() {
  if (!props.disabled && !agent.value)
    void change({ kind: 'grant', scope: scope.value, tabId: props.tabId, epoch: props.epoch, confirmed: true })
}
</script>
<template>
  <section class="preview-control" :aria-label="t.title">
    <div class="top">
      <button
        v-if="!agent"
        type="button"
        class="button quiet small"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        <ShieldCheck :size="14" aria-hidden="true" />{{ t.title }}
      </button>
      <span role="status" :class="{ active: !!agent }">{{ status }}</span>
      <template v-if="agent">
        <span>{{ t[agent.scope] }} · {{ t.expires }} {{ until }}</span>
        <button class="button revoke small" type="button" :disabled="updating" @click="change({ kind: 'revoke' })">
          {{ t.revoke }}
        </button>
      </template>
    </div>
    <div class="permissions" v-if="granting">
      <p>{{ t.hint }}</p>
      <div class="top">
        <select v-model="scope" :disabled="updating" :aria-label="t.scope">
          <option value="observe">{{ t.observe }}</option>
          <option value="test">{{ t.test }}</option>
        </select>
        <button type="button" class="button primary grant small" :disabled="blocked" @click="approve">
          {{ t.grant }}
        </button>
      </div>
      <p v-if="scope === 'test'" class="caution">{{ t.caution }}</p>
    </div>
    <p v-if="error" role="alert">{{ t.failed }}</p>
    <template v-if="agent">
      <p role="status" v-if="agent.running">{{ t.progress }} · {{ t.tools[agent.running] }}</p>
      <details v-if="agent.history.length">
        <summary>
          {{ t.history }} ({{ agent.history.length }}) · {{ t.tools[agent.history[agent.history.length - 1]!.name] }}
        </summary>
        <ol>
          <li v-for="(step, index) in agent.history" :key="index">
            <strong>{{ t.tools[step.name] }} · {{ t.states[step.state] }}</strong>
            <bdi>{{ step.route }} {{ step.detail }}</bdi>
          </li>
        </ol>
      </details>
    </template>
  </section>
</template>
<style scoped>
.preview-control {
  padding: 4px 10px;
  font-size: var(--text-s);
  color: var(--muted);
  overflow-wrap: anywhere;
  max-height: 24vh;
  overflow: auto;
  background: var(--sidebar);
  border-top: 1px solid var(--line);
  flex: none;
}
.top {
  display: flex;
  align-items: center;
  gap: 4px 8px;
  flex-wrap: wrap;
}
select {
  min-height: 26px;
  padding: 2px 6px;
  font-size: var(--text-s);
}
.active {
  color: var(--green);
}
.revoke {
  margin-left: auto;
}
.caution,
[role='alert'] {
  color: var(--amber);
}
p {
  margin: 4px 0;
}
summary {
  cursor: pointer;
}
ol {
  margin: 4px 0 0;
  padding-inline-start: 18px;
}
li {
  padding-block: 3px;
}
bdi {
  display: block;
  user-select: text;
}
</style>
