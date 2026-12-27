<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import { useHarnessStorage } from '../../stores/harness-storage'

import { onMounted, nextTick, useTemplateRef } from 'vue'
import { safeParse } from 'valibot'
import { defaultPolicy, logPolicy } from '../../../../shared/sessions/log-policy'
import type { StoragePlan, StorageRequest, StorageReply } from '../../../../shared/harness/storage'
import StorageRules from './StorageRules.vue'
import StorageRows from './StorageRows.vue'
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)

const emit = defineEmits<{ changed: [] }>()
const policy = ref(defaultPolicy())
const inventory = shallowRef<StoragePlan>()
const heading = useTemplateRef<HTMLElement>('heading')
const reviewButton = useTemplateRef<HTMLButtonElement>('reviewButton')
function cancel() {
  preview.value = undefined
  void nextTick(() => reviewButton.value?.focus())
}
const preview = shallowRef<StoragePlan>()
const selected = ref<string[]>([])
const store = useHarnessStorage()
const busy = computed(() => store.busy)
const warning = ref('')
const saved = ref(false)
function message(reason: Extract<StorageReply, { reason: string }>['reason']) {
  if (reason === 'busy') return c.value.busyLogs
  if (reason === 'stale') return c.value.staleLogs
  return c.value.storageError
}
function show(data: StoragePlan) {
  inventory.value = data
  policy.value = structuredClone(data.policy)
  selected.value = []
  preview.value = undefined
}
async function request(input: StorageRequest) {
  if (busy.value) return
  warning.value = ''
  saved.value = false
  const result = await store.execute(input)
  if ('reason' in result) {
    warning.value = message(result.reason)
    preview.value = undefined
    return
  }
  if (input.policy && !input.confirm) {
    preview.value = result.value
    void nextTick(() => heading.value?.focus())
    return
  }
  show(result.value)
  if (input.confirm) {
    saved.value = true
    emit('changed')
  }
}
function reload() {
  void request({ policy: null, selected: [], confirm: null })
}
function review() {
  const clean = (list: string[]) => list.map((line) => line.trim()).filter(Boolean)
  const parsed = safeParse(logPolicy, {
    ...policy.value,
    global: clean(policy.value.global),
    patterns: clean(policy.value.patterns)
  })
  if (!parsed.success) {
    warning.value = c.value.policyError
    return
  }
  void request({ policy: parsed.output, selected: [...selected.value], confirm: null })
}
function apply() {
  const plan = preview.value
  if (plan) void request({ policy: plan.policy, selected: [...selected.value], confirm: plan.version })
}
function bytes(n: number) {
  return n.toLocaleString() + ' ' + c.value.bytes
}
const affected = computed(() => preview.value?.rows.filter((row) => row.cause) ?? [])
const confirmation = computed(() =>
  affected.value.length ? c.value.deleteCount(affected.value.length) : c.value.saveRules
)
onMounted(reload)
</script>
<template>
  <section class="storage">
    <div class="topline">
      <h2>{{ c.usage }}</h2>
      <button class="button small" :disabled="busy" @click="reload">{{ c.reload }}</button>
    </div>
    <p role="alert" v-if="warning">{{ warning }}</p>
    <p role="status" v-if="saved">{{ c.applied }}</p>
    <p role="status" v-if="busy">{{ c.loading }}</p>
    <template v-if="preview">
      <h3 tabindex="-1" ref="heading">{{ c.review }}</h3>
      <p>{{ c.storageHint }}</p>

      <StorageRows :rows="affected" preview />
      <div class="actions">
        <div class="impact">
          <strong>{{ c.release }} · {{ bytes(preview.release) }}</strong>
          <span v-if="affected.length">{{ c.irreversible }}</span>
        </div>
        <button class="button" :disabled="busy" @click="cancel">{{ c.cancel }}</button>
        <button class="button primary" :disabled="busy" @click="apply">{{ confirmation }}</button>
      </div>
    </template>
    <template v-else-if="inventory">
      <p>{{ c.project }} · <strong>{{ bytes(inventory.bytes) }}</strong></p>
      <div class="storage-layout">
        <fieldset :disabled="busy">
          <StorageRules v-model="policy" />
          <button ref="reviewButton" class="button primary review-button" @click="review">
            {{ c.review }} · {{ c.selected(selected.length) }}
          </button>
        </fieldset>
        <StorageRows v-model="selected" :rows="inventory.rows" :disabled="busy" />
      </div>
    </template>
  </section>
</template>
<style scoped>
.storage {
  overflow: auto;
  min-height: 0;
  padding: 18px clamp(14px, 3cqw, 42px);
  line-height: 1.55;
  flex: 1;
  font-variant-numeric: tabular-nums;
}
.storage-layout {
  display: grid;
  grid-template-columns: minmax(260px, 2fr) minmax(0, 3fr);
  gap: 26px;
}
fieldset {
  border: 0;
  min-width: 0;
  padding: 0;
  margin: 0;
}
.topline,
.actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
h2,
h3 {
  font-size: 16px;
  margin: 0;
}
.actions {
  position: sticky;
  bottom: 0;
  background: var(--surface);
  padding: 10px 0;
}
.impact {
  display: grid;
  flex: 1 1 250px;
}
.impact span {
  color: var(--amber);
}
.actions {
  border-top: 1px solid var(--line);
}
.actions button,
.review-button {
  white-space: normal;
  height: auto;
  max-width: 100%;
}
.review-button {
  margin-top: 14px;
}
@container (max-width:780px) {
  .storage-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
