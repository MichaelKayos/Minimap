<script setup lang="ts">
/**
 * Ein Ziel im Dialog „Als Skill speichern …“ (workflows/32, S12, S16, S17): Ordner, die Agenten, die ihn lesen, und
 * der Zustand als Wort. Gewählt dazu die Umbenennung, Formfehler und Hinweise, die nur dieses Ziel hat, und beim
 * Entfernen, was wegfällt; ungewählt nur die Kopfzeile. Die Diffs stehen gesammelt darunter (WorkflowSkillDiffs).
 * Ein fremder Ordner steht da, lässt sich aber nicht wählen.
 */
import { computed } from 'vue'
import type { SkillTargetStatus } from '../../../../shared/workflows/skill'
import { useMessages } from '../../composables/use-i18n'
import { renamesFolder, skillFolderPath, targetLocked, targetWords, type SkillMode } from '../../workflows/skill-dialog'
import { agentLabel, type SkillFindings } from '../../workflows/skill-dialog-view'
import WorkflowSkillList from './WorkflowSkillList.vue'

const props = defineProps<{
  target: SkillTargetStatus
  mode: SkillMode
  checked: boolean
  busy: boolean
  /** Formfehler und Hinweise nur dieses Ziels; was alle teilen, steht über den Zielen. */
  findings: SkillFindings | undefined
}>()
defineEmits<{ toggle: [on: boolean] }>()
const t = useMessages()
const l = computed(() => t.value.workflows.skillDialog)
const path = computed(() => skillFolderPath(props.target.target, props.target.folder))
const agents = computed(() => agentLabel(props.target.target, t.value.providerSettings, l.value))
const locked = computed(() => targetLocked(props.target, props.mode))
const open = computed(() => props.checked && !locked.value)
const renameTo = computed(() => {
  const rename = renamesFolder(props.target) ? props.target.rename : null
  return open.value && props.mode !== 'remove' && rename
    ? l.value.renameTo(skillFolderPath(props.target.target, rename.folder))
    : ''
})
const removes = computed(() => (open.value && props.mode === 'remove' ? props.target.removes : []))
</script>
<template>
  <div class="skill-target" role="group" :aria-label="path" :data-target="target.target">
    <div class="head">
      <label class="pick">
        <input type="checkbox" :checked="checked" :disabled="locked || busy" @change="$emit('toggle', !checked)" />
        <code>{{ path }}</code>
      </label>
      <span class="agents">{{ agents }}</span>
      <span class="state" :class="target.status.state">{{ targetWords(target, l) }}</span>
    </div>
    <template v-if="open">
      <p v-if="renameTo" class="rename">
        <code>{{ renameTo }}</code>
      </p>
      <WorkflowSkillList :title="l.errors" :items="findings?.errors ?? []" error />
      <WorkflowSkillList :title="l.hints" :items="findings?.hints ?? []" />
      <WorkflowSkillList :title="l.removes" :items="removes" code />
    </template>
  </div>
</template>
<style scoped>
.skill-target {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
}
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
}
.pick {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
code {
  font: var(--text-s) var(--mono);
  overflow-wrap: anywhere;
}
.pick code {
  color: var(--text);
  font-weight: 600;
}
.state {
  margin-left: auto;
}
.agents,
.state,
.rename {
  color: var(--muted);
}
/* „abweichend“ wartet auf den Nutzer, ist aber kein Fehler: Text statt Grau, ohne Farbe (wie MCP-Server). */
.state.modified {
  color: var(--text);
  font-weight: 600;
}
.rename {
  margin: 0;
}
</style>
