<script setup lang="ts">
/** Der Titel eines Epics oder Features im Umfang als Weg dorthin: ein Epic öffnet seine Seite, ein Feature sein Board. */
import { useWorkflowNavigationStore } from '../../../stores/workflow-navigation'

const props = defineProps<{ kind: 'epic' | 'feature'; id: string; title: string }>()

const navigation = useWorkflowNavigationStore()
const show = (): void => (props.kind === 'epic' ? navigation.showEpic(props.id) : navigation.showBoard(props.id))
</script>

<template>
  <button type="button" class="text-button scope-title" @click="show">{{ title }}</button>
</template>

<style scoped>
.scope-title {
  padding: 0;
  font-weight: 600;
  overflow-wrap: anywhere;
}
</style>
