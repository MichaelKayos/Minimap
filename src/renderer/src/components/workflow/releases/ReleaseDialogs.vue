<script setup lang="ts">
/** Die Dialoge der Releases, höchstens einer ist offen (`dialogs.open`): anlegen, speichern, veröffentlichen, neues Ticket, Kriterium, Release Notes, Meldungen. */
import { computed, defineAsyncComponent } from 'vue'
import { useWorkflowDialogsStore } from '../../../stores/workflow-dialogs'
import NewReleaseDialog from './NewReleaseDialog.vue'
import SaveReleaseDialog from './SaveReleaseDialog.vue'
import SaveReleasesDialog from './SaveReleasesDialog.vue'

// Erst bei „Veröffentlichen …“ (releases/05).
const PublishReleaseDialog = defineAsyncComponent(() => import('./PublishReleaseDialog.vue'))

// Erst bei „Neues Ticket …“ (releases/09).
const NewReleaseTicketDialog = defineAsyncComponent(() => import('./NewReleaseTicketDialog.vue'))

// Erst bei „Kriterium hinzufügen …“ (releases/10).
const AddCriterionDialog = defineAsyncComponent(() => import('./AddCriterionDialog.vue'))

// Erst bei „Entwurf erzeugen“ und „Neu erzeugen …“ (releases/11).
const ReleaseNotesDialog = defineAsyncComponent(() => import('./ReleaseNotesDialog.vue'))

// Erst bei „Meldung zuordnen …“ und beim Entfernen einer Meldung (releases/12).
const AssignFollowUpDialog = defineAsyncComponent(() => import('./AssignFollowUpDialog.vue'))
const FollowUpDiffDialog = defineAsyncComponent(() => import('./FollowUpDiffDialog.vue'))

const dialogs = useWorkflowDialogsStore()
const kind = computed(() => dialogs.current?.kind)
/** Die Dialoge zu einem Release, von dessen Seite oder Bahn sie kommen; sie nehmen seine Datei und, was der Eintrag sonst nennt. */
const forRelease = {
  'new-release-ticket': NewReleaseTicketDialog,
  'add-criterion': AddCriterionDialog,
  'release-notes': ReleaseNotesDialog,
  'assign-follow-up': AssignFollowUpDialog,
  'remove-follow-up': FollowUpDiffDialog,
  'save-release': SaveReleaseDialog,
  'publish-release': PublishReleaseDialog
}
const pageDialog = computed(() => {
  const open = dialogs.current
  if (!open || !('fileName' in open)) return undefined
  const { kind, ...props } = open
  return { is: forRelease[kind], props }
})
</script>

<template>
  <NewReleaseDialog v-if="kind === 'new-release'" @close="dialogs.close" />
  <SaveReleasesDialog v-else-if="kind === 'save-releases'" @close="dialogs.close" />
  <component :is="pageDialog.is" v-else-if="pageDialog" v-bind="pageDialog.props" @close="dialogs.close" />
</template>
