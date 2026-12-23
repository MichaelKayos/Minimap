<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { LINK_LIMITS } from '../../../../shared/work-contexts/links'
import { WORK_CONTEXT_LIMITS } from '../../../../shared/work-contexts/model'
import WorkPackagePr from './WorkPackagePr.vue'
import WorkPackageResult from './WorkPackageResult.vue'
import WorkPackageTree from './WorkPackageTree.vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkPackagesStore } from '../../stores/work-packages'
import { useWorkContextLifecycleStore } from '../../stores/work-context-lifecycle'
import { packageGroups } from '../../workflow/work-package'

const emit = defineEmits<{ close: [] }>()

const board = useWorkflowStateStore()
const packages = useWorkPackagesStore()
const lifecycle = useWorkContextLifecycleStore()
const t = useMessages()
const words = computed(() => t.value.workflow.features.workPackage)
const title = ref(packages.pending?.title ?? '')
const target = ref('')
const selected = ref(new Set<string>(packages.pending?.paths))
const automatic = computed(() => (packages.enabled ? words.value.withPr : words.value.automatic))
const saved = ref(false)
const failed = ref(!!packages.pending)
const showResult = computed(() => saved.value || packages.busy || failed.value)
const loading = ref(false)
const loadFailed = ref(false)
void packages.load()

watch(target, async (id, _, cleanup) => {
  selected.value.clear()
  loadFailed.value = false
  loading.value = !!id
  if (!id) return
  let outdated = false
  cleanup(() => {
    outdated = true
  })
  const [result] = await Promise.all([lifecycle.loadLinks(id), packages.loadDrafts()])
  if (!outdated) {
    loading.value = false
    loadFailed.value = !result
  }
})
const links = computed(() => lifecycle.links[target.value] ?? [])
const attached = computed(() =>
  target.value && packages.enabled && !loading.value ? packages.draftOf(target.value) : undefined
)
const canCreateDraft = computed(
  () => !!target.value && packages.enabled && !attached.value && links.value.some((l) => l.kind === 'ticket')
)
const label = computed(() =>
  target.value ? (paths.value.length ? words.value.add : words.value.createPr) : words.value.create
)
const capacity = computed(() => LINK_LIMITS.links - links.value.length)
const groups = computed(() => {
  const known = new Set(links.value.filter((link) => link.kind === 'ticket').map((link) => link.ref))
  return packageGroups(
    board.features,
    board.tickets.filter((ticket) => !known.has(ticket.path)),
    board.config?.epics ?? []
  )
})
const paths = computed(() =>
  groups.value.flatMap((group) =>
    group.tickets.filter((ticket) => selected.value.has(ticket.path)).map((ticket) => ticket.path)
  )
)
const ready = computed(
  () =>
    !loading.value &&
    !loadFailed.value &&
    (target.value || title.value.trim()) &&
    (paths.value.length > 0 || canCreateDraft.value) &&
    paths.value.length <= capacity.value
)

function toggle(items: readonly { path: string }[]) {
  const remove = items.every((item) => selected.value.has(item.path))
  for (const item of items) {
    if (remove) selected.value.delete(item.path)
    else selected.value.add(item.path)
  }
}
async function save() {
  const job = packages.pending
  if (!job && !ready.value) return
  saved.value = await packages.save(title.value.trim(), target.value, job?.paths ?? paths.value)
  failed.value = !saved.value
}
function close() {
  packages.reset()
  emit('close')
}
</script>
<template>
  <section class="package-panel">
    <div class="row">
      <h2>{{ words.open }}</h2>
      <button type="button" class="button quiet" :disabled="packages.busy" @click="close">{{ words.back }}</button>
    </div>
    <WorkPackageResult v-if="showResult" :saved="saved" :title="title" :target="target" @retry="save" />
    <template v-else>
      <div class="row">
        <label
          >{{ words.target }}
          <select v-model="target">
            <option value="">{{ words.new }}</option>
            <optgroup v-if="packages.targets.length" :label="words.assigned">
              <option v-for="row in packages.targets" :key="row.id" :value="row.id">
                {{ row.title }} · {{ row.id.slice(0, 8) }}
              </option>
            </optgroup>
          </select>
        </label>
        <label v-if="!target"
          >{{ words.name }} <input v-model="title" type="text" :maxlength="WORK_CONTEXT_LIMITS.title"
        /></label>
      </div>
      <p>{{ words.hint }} <span v-if="!target">{{ automatic }}</span></p>
      <WorkPackagePr v-if="attached" :pr="attached" />
      <div class="row toolbar">
        <span aria-live="polite"
          >{{ words.selected }} ({{ paths.length }}) · {{ words.capacity }} ({{ capacity }})</span
        >
        <button type="button" class="button quiet" :disabled="!paths.length" @click="selected.clear()">
          {{ words.clear }}
        </button>
        <button type="button" class="button" :disabled="!ready" @click="save">
          {{ label }}
        </button>
      </div>
      <WorkPackageTree
        :groups="groups"
        :selected="selected"
        :loading="loading"
        :load-failed="loadFailed"
        @toggle="toggle"
      />
    </template>
  </section>
</template>
<style scoped>
.package-panel {
  max-width: 960px;
  margin: 0 auto;
  overflow-wrap: anywhere;
}
.row,
label {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.row {
  flex-wrap: wrap;
  justify-content: space-between;
}
.row label {
  flex-wrap: wrap;
  flex: 1 1 280px;
}
input[type='text'],
select {
  width: 100%;
  min-width: 0;
}
p,
code {
  color: var(--muted);
}
.toolbar {
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}
</style>
