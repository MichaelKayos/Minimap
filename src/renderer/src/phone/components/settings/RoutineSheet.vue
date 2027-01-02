<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import RoutineList from './RoutineList.vue'
import { computed, watch, ref } from 'vue'
import type { RoutineOrder, RoutineRow, RoutineConfig, RoutineProvider } from '../../../../../shared/remote/routines'
import { routineOrders } from '../../api/routines'
import { usePhone } from '../../composables/use-phone'
import { useConnection } from '../../composables/use-connection'
import { useRemoteText } from '../../composables/use-remote-text'
import BottomSheet from '../frame/BottomSheet.vue'

import RoutineActions from './RoutineActions.vue'
import RoutineDetail from './RoutineDetail.vue'
import RoutineForm from './RoutineForm.vue'
const props = defineProps<{ project: string; name: string }>()
defineEmits<{ close: [] }>()
const t = useRemoteText()
const words = computed(() => t.value.routines)
const { send } = useConnection()
const changeRoutines = routineOrders(send)
const providers = ref<RoutineProvider[]>([])
const rows = ref<RoutineRow[]>([])
const busy = ref(false)
const loaded = ref(false)
const error = ref('')
const editing = ref(false)
const removing = ref(false)
const selected = ref('')
const row = computed(() => rows.value.find((item) => item.id === selected.value))
const latest = computed(() => row.value?.runs[0])
const stopping = ref('')
let refreshPending = false
function stopRun() {
  const item = row.value
  const run = latest.value
  if (!item || !run || busy.value) return
  stopping.value = run.id
  void update({ kind: 'stop', id: item.id, revision: item.revision, run: run.id })
}
const title = computed(() =>
  editing.value ? (row.value ? words.value.edit : words.value.create) : (row.value?.config.name ?? words.value.title)
)
function showBinding(action: RoutineOrder['action']) {
  if (action.kind !== 'run' && action.kind !== 'toggle') return false
  const item = rows.value.find((entry) => entry.id === action.id)
  if (!item) return false
  item.needsBinding = true
  item.config.enabled = false
  error.value = ''
  return true
}
async function update(action: RoutineOrder['action']) {
  if (busy.value) {
    if (action.kind === 'list') refreshPending = true
    return
  }
  refreshPending = false
  busy.value = true
  const reply = await changeRoutines({ project: props.project, action })
  busy.value = false
  if ('reason' in reply) {
    stopping.value = ''
    if (reply.reason === 'rebind' && showBinding(action)) return
    if (reply.reason === 'confirmed') {
      back()
      loaded.value = false
    }
    error.value = words.value.problem[reply.reason]
    return
  }
  error.value = ''
  loaded.value = true
  providers.value = reply.providers ?? ['claude-code']
  rows.value = reply.rows
  if (action.kind === 'save' || action.kind === 'remove') back()
  if (refreshPending && !editing.value && !removing.value) void load()
}
function save(config: RoutineConfig) {
  const previous = row.value
  void update({ kind: 'save', config, ...(previous && { previous: { id: previous.id, revision: previous.revision } }) })
}
function act(kind: 'run' | 'toggle' | 'remove') {
  const item = row.value
  if (item) void update({ kind, id: item.id, revision: item.revision })
}
function back() {
  removing.value = false
  editing.value = false
  selected.value = ''
  error.value = ''
}
const load = () => update({ kind: 'list' })
watch(
  usePhone().sessions.rows,
  () => {
    if (!editing.value && !removing.value && !error.value) void load()
  },
  { immediate: true }
)
</script>
<template>
  <BottomSheet :title="title" :note="name" steady @close="$emit('close')">
    <div class="px-4 pb-4">
      <div v-if="error" role="alert" class="text-error">
        {{ error }}
        <UButton v-if="!editing" variant="ghost" class="min-h-11" :disabled="busy" @click="load">
          {{ words.reload }}
        </UButton>
      </div>
      <p v-if="!loaded && busy" role="status">{{ t.loading }}</p>
      <RoutineForm
        v-if="editing"
        :providers="providers"
        :project="project"
        :initial="row?.config"
        :busy="busy"
        @save="save"
        @cancel="back"
      />
      <template v-else-if="row">
        <UButton variant="ghost" class="min-h-11" @click="back">{{ t.back }}</UButton>
        <RoutineDetail :row="row">
          <RoutineActions
            v-model:removing="removing"
            :row="row"
            :busy="busy"
            :stopping="stopping === latest?.id"
            @act="act"
            @edit="editing = true"
            @stop="stopRun"
          />
        </RoutineDetail>
      </template>
      <RoutineList v-else-if="loaded" :rows="rows" @select="selected = $event" @create="editing = true" />
    </div>
  </BottomSheet>
</template>
