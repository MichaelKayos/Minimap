<script setup lang="ts">
import WorkflowOutgoing from '../WorkflowOutgoing.vue'
import { computed, ref } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { useWorkflowRunsStore } from '../../../stores/workflow-runs'
import type { WorkflowDefinition } from '../../../../../shared/workflows/model'
const props = defineProps<{ definition: WorkflowDefinition; taskId?: string | undefined }>()
const checked = defineModel<string[]>({ required: true })
const store = useWorkflowRunsStore()
const t = useMessages()
const l = computed(() => t.value.workflows.monitor)
const secrets = ref<Record<string, string>>({})
const saved = ref<string[]>([])
const permissionList = computed(() =>
  (store.plan?.permissions ?? []).filter((p) => !props.taskId || p.nodeIds.includes(props.taskId))
)
function title(id: string) {
  return props.definition.nodes.find((n) => n.id === id)?.name || id
}
async function remember(name: string) {
  const value = secrets.value[name]
  if (!value) return
  if (await store.saveSecret(name, value)) {
    delete secrets.value[name]
    saved.value.push(name)
  }
}
</script>
<template>
  <p v-if="permissionList.length" class="hint">{{ l.noGrant }}</p>
  <div v-for="p in permissionList" :key="p.key" class="grant">
    <label class="check-toggle"
      ><input v-model="checked" type="checkbox" :value="p.key" /><strong
        >{{ l.rights[p.right] }} · {{ p.target }}</strong
      ></label
    >
    <div class="hint">
      {{ t.workflows.canvas.fields.choices[p.level] }} · {{ (taskId ? [taskId] : p.nodeIds).map(title).join(', ') }}
    </div>
    <WorkflowOutgoing
      v-if="p.right === 'http'"
      :node="definition.nodes.find((n) => n.id === (taskId ?? p.nodeIds[0]))"
    />
    <template v-if="p.right === 'secret'">
      <label class="field"
        ><span>{{ l.secretHint }}</span><input type="password" autocomplete="new-password" v-model="secrets[p.target]"
      /></label>
      <button type="button" class="button" :disabled="store.busy || !secrets[p.target]" @click="remember(p.target)">
        {{ l.secrets }}
      </button>
      <span v-if="saved.includes(p.target)" role="status">{{ l.stored }}</span>
    </template>
  </div>
</template>
<style scoped>
.grant {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 6px;
  padding: 10px 0;
  border-top: 1px solid var(--line);
  overflow-wrap: anywhere;
}
</style>
