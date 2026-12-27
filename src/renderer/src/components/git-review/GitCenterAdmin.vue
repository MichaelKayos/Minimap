<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { safeParse } from 'valibot'
import { adminEdit, publishTag, type AdminEdit } from '../../../../shared/git/administration'
import { api } from '../../app/api'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import { useGitActionsStore } from '../../stores/git-actions'
import { useGitBarStore } from '../../stores/git-bar'
import { useGitSyncStore } from '../../stores/git-sync'
import type { WorkingState } from '../../../../shared/git/working-changes'
import type { ReferenceCatalog } from '../../git-bar/center-references'
const props = defineProps<{ working: WorkingState; catalog: ReferenceCatalog }>()
const emit = defineEmits<{ refresh: [] }>()
const messages = useGitCenterMessages()
const c = computed(() => messages.value.gitCenter)
const words = computed(() => messages.value.gitActions.admin)
const ops: (AdminEdit['op'] | 'publishTag')[] = [
  'addRemote',
  'renameRemote',
  'setRemote',
  'removeRemote',
  'deleteTag',
  'publishTag'
]
const op = ref<(typeof ops)[number]>('addRemote')
const name = ref('')
const remote = ref('')
const tag = ref('')
const url = ref('')
const previous = ref('')
const object = ref('')
const note = ref('')
const error = ref(false)
const sync = useGitSyncStore()
const actions = useGitActionsStore()
const bar = useGitBarStore()
const needsAddress = computed(() => op.value !== 'addRemote' && op.value !== 'deleteTag')
const needsTag = computed(() => op.value === 'deleteTag' || op.value === 'publishTag')
const needsUrl = computed(() => op.value === 'addRemote' || op.value === 'setRemote')
async function loadAddress() {
  const result = await api.gitBar.inspect({ kind: 'address', remote: remote.value })
  return result.ok && !result.truncated ? result.text : ''
}
watch([remote, op, tag, () => props.catalog], async (_, __, invalidate) => {
  let active = true
  invalidate(() => {
    active = false
  })
  previous.value = ''
  object.value = ''
  error.value = false
  try {
    if (needsAddress.value && remote.value) {
      const result = await loadAddress()
      if (!active) return
      previous.value = result
      error.value = !result
    }
    if (needsTag.value && tag.value) {
      const read = await api.gitBar.inspect({ kind: 'tagObject', name: tag.value })
      if (active && read.ok && !read.truncated) object.value = read.text.trim()
    }
  } catch {
    if (active) error.value = true
  }
})
const request = computed(() => {
  const { head, branch } = props.working
  const data = {
    remote: remote.value,
    name: needsTag.value ? tag.value : name.value,
    url: url.value,
    previous: previous.value,
    object: object.value
  }
  if (op.value === 'publishTag') {
    const parsed = safeParse(publishTag, { kind: 'publish-tag', ...data })
    return parsed.success ? parsed.output : undefined
  }
  const parsed = safeParse(adminEdit, { op: op.value, ...data })
  if (!parsed.success || !head) return undefined
  return { kind: 'revision' as const, edit: { operation: 'admin' as const, head, branch, change: parsed.output } }
})
async function run() {
  const action = request.value
  if (!action || actions.running) return
  if (action.kind === 'publish-tag' && !bar.open) bar.toggle()
  const result = await actions.run(action)
  note.value = result.ok ? messages.value.gitActions.revision.done : messages.value.gitActions.reasons[result.reason]
  if (result.ok) {
    remote.value = ''
    tag.value = ''
    name.value = ''
    url.value = ''
    emit('refresh')
  }
}
</script>
<template>
  <details>
    <summary>{{ c.administration }}</summary>
    <form @submit.prevent="run">
      <label
        >{{ c.operation
        }}<select v-model="op">
          <option v-for="item in ops" :key="item" :value="item">{{ words[item] }}</option>
        </select></label
      >
      <label v-if="op === 'addRemote'">{{ c.remoteName }}<input v-model.trim="remote" required /></label>
      <label v-else-if="needsAddress"
        >{{ c.remoteName
        }}<select v-model="remote" required>
          <option v-for="item in sync.remotes" :key="item">{{ item }}</option>
        </select></label
      >
      <small>{{ previous }}</small>
      <label v-if="op === 'renameRemote'">{{ c.nextName }}<input v-model.trim="name" required /></label>
      <label v-if="needsUrl">{{ c.address }}<input v-model.trim="url" required spellcheck="false" /></label>
      <small v-if="needsUrl || error">{{ c.addressHint }}</small>
      <label v-if="needsTag"
        >{{ c.tagName
        }}<select v-model="tag" required>
          <option v-for="item in catalog.tags" :key="item.ref">{{ item.label }}</option>
        </select></label
      >
      <small>{{ object }}</small>
      <button class="button small" :disabled="!request || !!actions.running">{{ c.reviewAdmin }}</button>
      <p role="status">{{ note }}</p>
    </form>
  </details>
</template>
<style scoped>
form {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
  padding: 8px;
  overflow-wrap: anywhere;
}
form label {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  padding: 0;
  min-width: 0;
  gap: 4px;
}
select,
input {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  font: inherit;
  min-width: 0;
  padding: 5px;
  border: 1px solid var(--field-line);
  color: inherit;
  background: var(--inset);
}
button {
  white-space: normal;
  height: auto;
}
small:empty,
p:empty {
  display: none;
}
</style>
