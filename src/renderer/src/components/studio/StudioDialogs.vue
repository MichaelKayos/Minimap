<script setup lang="ts">
/**
 * Die Dialoge des Studios (Dev-URL, Session zuordnen, Designsystem importieren, duplizieren, löschen, einrichten,
 * wählen): Beitrag des Design-Studios zu den Dialogen der Umgebung (`dialogs`, erweiterungen/36), vorher in
 * `EnvironmentDialogs.vue`. Sie kommen auch aus der rechten Seitenleiste, während die linke eingeklappt ist
 * (design-studio/16). Jeder ist ein `<dialog>` in der obersten Ebene; darum stehen sie ohne Hülle nebeneinander.
 */
import { computed } from 'vue'
import { useStudioStore } from '../../stores/studio'
import { useStudioDesignSystemApplyStore } from '../../stores/studio-design-system-apply'
import { useStudioDesignSystemsStore } from '../../stores/studio-design-systems'
import StudioAssignDialog from './StudioAssignDialog.vue'
import StudioDevUrlDialog from './StudioDevUrlDialog.vue'
import StudioDesignSystemDialog from './StudioDesignSystemDialog.vue'
import StudioDesignSystemChooseDialog from './StudioDesignSystemChooseDialog.vue'
import StudioDesignSystemDeleteDialog from './StudioDesignSystemDeleteDialog.vue'

const studio = useStudioStore()
const designSystems = useStudioDesignSystemsStore()
/** „Designsystem wählen“ an einem Prototyp (design-systems/09). */
const designSystemApply = useStudioDesignSystemApplyStore()
/** Der Dialog eines Designsystems ohne Session (design-systems/06); Löschen hat einen eigenen (design-systems/12). */
const designSystemDialog = computed(() => {
  const request = designSystems.dialog
  return request && request.kind !== 'delete' ? request : undefined
})
const designSystemDeleting = computed(() => {
  const request = designSystems.dialog
  return request?.kind === 'delete' ? request.id : undefined
})
</script>

<template>
  <StudioDevUrlDialog
    v-if="studio.dialog?.kind === 'dev-url'"
    :key="studio.dialog.id"
    @close="studio.dialog = undefined"
  />
  <StudioAssignDialog
    v-else-if="studio.dialog?.kind === 'assign'"
    :key="studio.dialog.id"
    :prototype-id="studio.dialog.id"
    @close="studio.dialog = undefined"
  />
  <StudioDesignSystemDialog
    v-if="designSystemDialog"
    :key="JSON.stringify(designSystemDialog)"
    :request="designSystemDialog"
    @close="designSystems.closeDialog()"
  />
  <StudioDesignSystemDeleteDialog
    v-if="designSystemDeleting"
    :key="designSystemDeleting"
    :id="designSystemDeleting"
    @close="designSystems.closeDialog()"
  />
  <StudioDesignSystemChooseDialog
    v-if="designSystemApply.choosing"
    :key="designSystemApply.choosing"
    :prototype="designSystemApply.choosing"
    @close="designSystemApply.choosing = undefined"
  />
</template>
