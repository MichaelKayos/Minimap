<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Automation } from '../../../../shared/sessions/native-automation'
import type { SessionId } from '../../../../shared/brands'
import { isProjectStop } from '../../../../shared/cli-calls/types'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { providerName } from '../../sessions/session-identity'
const props = defineProps<{ job: Automation; disabled: boolean }>()
const emit = defineEmits<{
  action: [action: 'run' | 'pause' | 'remove']
  open: [id: SessionId]
  edit: []
  draft: [text: string]
}>()
const messages = useMessages()
const t = computed(() => messages.value.nativeAutomation)
const deleting = ref(false)
const config = computed(() => props.job.config)
const last = computed(() => props.job.last)
const statusHint = computed(() => {
  const result = last.value
  if (isProjectStop(result?.reason)) return messages.value.failures.refusals[result.reason]
  if (result?.reason) return t.value.blocked
  if (result?.state === 'uncertain') return t.value.unknown
  return result?.partial ? t.value.partial : undefined
})
const next = computed(() => {
  const { enabled, hold, next } = props.job
  if (!enabled) return t.value.paused
  // Wartet auf das Konto und läuft danach einmal nach (mehrere-konten/23).
  return hold ? messages.value.failures.refusals[hold] : t.value.next + ' · ' + date(next)
})
const active = computed(() => last.value?.state === 'running' || last.value?.state === 'waiting')
const target = computed(() => {
  const c = config.value
  if (c.kind === 'ci') return [c.repository, c.branch, c.base].join(' · ')
  if (c.kind === 'agent') return [providerName(c.providerId, messages.value.providerSettings), c.model].join(' · ')
  return ''
})
const controls = computed(() => {
  const labels = t.value
  const result: { label: string; action: 'run' | 'pause' | 'edit' | 'remove' }[] = []
  if (props.job.enabled) {
    if (!active.value && !props.job.hold) result.push({ label: labels.run, action: 'run' })
    result.push({ label: labels.pause, action: 'pause' })
  }
  if (!active.value)
    result.push(
      { label: props.job.enabled ? labels.edit : labels.resume, action: 'edit' },
      { label: labels.remove, action: 'remove' }
    )
  return result
})
function act(action: 'run' | 'pause' | 'edit' | 'remove') {
  if (action === 'edit') return emit('edit')
  if (action === 'remove') {
    deleting.value = true
    return
  }
  emit('action', action)
}
function date(value: number) {
  return new Date(value).toLocaleString(currentLocale(), { dateStyle: 'short', timeStyle: 'short' })
}
function follow(item: string) {
  emit('draft', config.value.instruction + '\n\n' + item)
}
</script>
<template>
  <article>
    <strong>{{ t.kinds[config.kind] }} · {{ t.intervals[config.minutes] }}</strong>
    <p v-if="target">{{ target }}</p>
    <div class="instruction">{{ config.instruction }}</div>
    <p>{{ next }}</p>
    <section v-if="last">
      <span>{{ t.last }} · {{ date(last.at) }} · {{ t.states[last.state] }}</span>
      <p v-if="statusHint">{{ statusHint }}</p>
      <button v-if="last.child" type="button" class="button" @click="emit('open', last.child)">{{ t.child }}</button>
      <ul v-if="last.items.length">
        <li v-for="(item, i) in last.items" :key="i">
          <bdi>{{ item }}</bdi
          ><button type="button" class="button" :disabled="disabled" @click="follow(item)">{{ t.draft }}</button>
        </li>
      </ul>
    </section>
    <div class="controls" v-if="deleting">
      <span>{{ t.confirmDelete }}</span>
      <button type="button" class="button quiet" @click="deleting = false">{{ t.cancel }}</button>
      <button type="button" class="button danger" :disabled="disabled" @click="emit('action', 'remove')">
        {{ t.remove }}
      </button>
    </div>
    <div class="controls" v-else>
      <button
        v-for="item in controls"
        :key="item.action"
        type="button"
        class="button quiet"
        :disabled="disabled"
        @click="act(item.action)"
      >
        {{ item.label }}
      </button>
    </div>
  </article>
</template>
<style scoped>
article {
  border-top: 1px solid var(--line);
  padding-block: 14px;
}
section {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: start;
  gap: 6px;
  padding-block: 6px;
}
.instruction {
  white-space: pre-wrap;
  max-height: 8rem;
  overflow: auto;
  margin-block: 6px;
}
ul {
  list-style: none;
  padding: 0;
  width: 100%;
  margin: 0;
}
li,
.controls {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
li {
  justify-content: space-between;
  margin-top: 8px;
}
bdi {
  min-width: 0;
  flex: 1;
}
.controls {
  margin-top: 8px;
}
.button {
  padding: 4px 8px;
  min-height: 28px;
  font-size: var(--text-m);
}
</style>
