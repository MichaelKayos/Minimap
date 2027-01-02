<script setup lang="ts">
import { computed, reactive, ref, useTemplateRef } from 'vue'
import type { NewSessionRequest } from '../../../../shared/new-session'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useTerminalDraft } from '../../composables/use-terminal-draft'
import { emptyNewSessionInput } from '../../sessions/new-session-form'
import { useNewSessionStart } from '../../composables/use-new-session-start'
import { shortcutsFor } from '../../menus/shortcuts'
import AppIcon from '../ui/AppIcon.vue'
import StartFormFailure from './StartFormFailure.vue'
import SessionStartFolder from './SessionStartFolder.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import LinkSearch from '../sessions/LinkSearch.vue'
import TicketPreset from '../sessions/TicketPreset.vue'
import { useNewSessionStore } from '../../stores/new-session'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useProviderSettingsStore } from '../../stores/provider-settings'
import { useDirectStart } from '../../composables/use-direct-start'
import { useAccountChoice } from '../../composables/use-account-choice'
import { useSessionTarget } from '../../composables/use-session-target'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import NativeNewWorktree from './NativeNewWorktree.vue'
import NewAgentOptions from './NewAgentOptions.vue'
import SessionStartApproval from './SessionStartApproval.vue'
import AccountChoice from './AccountChoice.vue'
import SessionTargetChoice from './SessionTargetChoice.vue'
import CloudSessionButton from './CloudSessionButton.vue'
import NewSessionSummary from './NewSessionSummary.vue'
import NewSessionSettings from './NewSessionSettings.vue'
import NewSessionActions from './NewSessionActions.vue'
import NewSessionWorkContexts from './NewSessionWorkContexts.vue'
import NewSessionCaption from './NewSessionCaption.vue'
import { ticketSubtitle, type DialogPreset, type SessionLink } from '../../sessions/dialog-preset'
import { useDialogTicket } from '../../composables/use-dialog-ticket'
import { useNewSessionWorktree } from '../../composables/use-new-session-worktree'
import { useDesignSystemRequest } from '../../composables/use-design-system-request'
import { NEW_WORKTREE, NO_WORKTREE } from '../../sessions/worktree-choice'

/**
 * Der Dialog „Neue Session“, als Fenster über dem Raster. Mit `preset` für ein
 * Ticket vorbefüllt, oder nur mit dem Prompt einer Vorlage (Session ohne Feature).
 */
const props = defineProps<{ preset?: DialogPreset | undefined }>()
const emit = defineEmits<{ cancel: []; start: [request: NewSessionRequest, ticket?: SessionLink] }>()

const target = useSessionTarget(props.preset)
const { kind, key, choices, selected, loaded, native, direct, offer } = target
const accountChoice = useAccountChoice(selected)
const { accounts, missingName, id: accountId, visible: severalAccounts, signingIn } = accountChoice
const providers = useProviderSettingsStore()
const sidebar = useSidebarActions()
const launchDirect = useDirectStart()
const agent = useTemplateRef<InstanceType<typeof NewAgentOptions>>('agent')
const folderSearch = useTemplateRef('folderSearch')
const linkSearch = useTemplateRef('linkSearch')

/** `''` steht in jeder Auswahl für „Standard“. */
const input = reactive(emptyNewSessionInput(props.preset))
const {
  options,
  folders,
  environmentName,
  ready,
  optionSummary,
  pickedProfile,
  selectedProviderBlocked,
  bypass,
  reset,
  optionsOpen,
  background,
  startHint,
  invalidTerminal,
  terminalFailure,
  showReset
} = useTerminalDraft(input, props.preset, offer, direct, selected, native, severalAccounts)
const shortcut = shortcutsFor(api.host)
const t = useMessages()
// Worktree, Basis und der Absatz für den Agenten (worktree-management/04, 05, 07).
const { worktreeChoice, worktreeBase, worktreeInfo, requestedWorktree, chatFolder, canCreate, chooseWorktree } =
  useNewSessionWorktree(
    props.preset,
    input,
    computed(() => !background.value)
  )
const dialogTicket = useDialogTicket(props.preset, input, direct, worktreeChoice)
const { ticket, moveTicket, link, linkField, directFolder, directLink } = dialogTicket
// Ein neues Designsystem (design-systems/06): Beschreibung und ein Startauftrag, der Name und Beschreibung folgt.
const designSystem = useDesignSystemRequest(props.preset?.designSystem, input)
/** Unter dem Titel: was die Session mit dem Ticket tut, sonst woraus das neue Designsystem entsteht. */
const subtitle = computed(() => ticketSubtitle(ticket) ?? designSystem?.subtitle.value)
/** Die Beschriftung des Auftrags: beim neuen Designsystem Pflicht, von Hand geändert „angepasst“; sonst „optional“. */
const promptCaption = computed(
  () => designSystem?.caption.value ?? { text: t.value.sessionDialogs.newSession.prompt, optional: true }
)
const pending = ref(false)
const requirement = props.preset?.agent
const rows = props.preset ? 9 : 4
const preparing = computed(() => pending.value || securing.value)
const locked = computed(() => !!agent.value?.locked || directPending.value || preparing.value)
const busy = computed(() => !loaded.value || locked.value || signingIn.value)
const {
  confirmed,
  confirmLabel,
  startLabel,
  templateIncompatible,
  provisionTarget,
  chat,
  targetStatus,
  securing,
  startBlocked,
  blockedReason,
  directPending,
  directFailure,
  submit,
  signedIn,
  fullPending,
  confirmFull,
  cancelFull,
  keydown
} = useNewSessionStart(
  {
    preset: props.preset,
    input,
    target,
    startHint,
    ready,
    selectedProviderBlocked,
    invalidChoice: invalidTerminal,
    directLink,
    chatBlocked: () => native.value && worktreeChoice.value === NEW_WORKTREE,
    account: accountChoice,
    moveTicket,
    link,
    requestedWorktree,
    modifier: shortcut.modifier,
    agent: () => agent.value ?? undefined,
    settleFolder: () => folderSearch.value?.settle(),
    settleLink: () => linkSearch.value?.settle()
  },
  {
    beginAssignment: (path) => useWorkflowStateStore().beginAssignment(path),
    launchDirect,
    remember: (target) => void providers.remember(target),
    showAgent: (session, ticket) => useNewSessionStore().showAgent(session, ticket),
    start: (request, ticket) => emit('start', request, ticket),
    close: () => emit('cancel')
  }
)

/** Das Zahnrad bei der Session-Art: schließt wie Abbrechen und springt zur Gruppe Anbieter (Entscheidung 28). */
function openProviderSettings() {
  emit('cancel')
  void sidebar.settings('providers')
}
</script>

<template>
  <!--
    Ein modales <dialog>: Das Raster dahinter ist so lange nicht bedienbar.
    Esc löst „cancel“ aus. Schließt der Browser ohne dieses Ereignis, zählt
    „close“. Ein Klick daneben schließt nicht, sonst ginge der Text verloren.
  -->
  <ModalDialog
    class="modal-dialog form-dialog new-session-dialog"
    aria-labelledby="new-session-title"
    :busy="preparing"
    return-focus
    @close="$emit('cancel')"
    @keydown="keydown"
  >
    <header class="dialog-heading">
      <div class="heading-text">
        <h1 id="new-session-title">{{ t.sessionDialogs.newSession.title }}</h1>
        <!-- Was die Session mit dem Ticket tut: „Triagieren · #02“ (workflow-board/32), oder woraus das Designsystem entsteht. -->
        <p v-if="subtitle" class="subtitle">{{ subtitle }}</p>
      </div>
      <CloudSessionButton
        :available="!preset"
        :disabled="busy"
        :confirming="fullPending"
        :named="!!input.name"
        :draft="!!input.prompt"
        @opened="$emit('cancel')"
      />
      <button
        type="button"
        class="button quiet close"
        :disabled="preparing"
        :aria-label="t.sessionDialogs.closeDialog"
        @click="$emit('cancel')"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <div class="fields">
      <TicketPreset v-if="ticket" :ticket="ticket" />
      <StartFormFailure :failure="terminalFailure" />

      <!-- Der Auftrag bleibt beim Wechsel von Anbieter und Art erhalten. -->
      <label class="field">
        <NewSessionCaption :text="t.sessionDialogs.newSession.name" :optional="!designSystem" />
        <input v-model="input.name" :readonly="locked" type="text" autocomplete="off" :autofocus="!!designSystem" />
      </label>
      <label v-if="designSystem?.describes" class="field">
        <span class="caption">{{ designSystem.words.value.description }}</span>
        <textarea
          v-model="designSystem.description.value"
          :readonly="locked"
          rows="3"
          data-design-description
        ></textarea>
      </label>

      <SessionTargetChoice
        v-model="kind"
        :choices="choices"
        :selected="selected"
        :disabled="busy"
        :key-of="key"
        :status="targetStatus"
        @settings="openProviderSettings"
      />
      <AccountChoice
        v-if="severalAccounts"
        v-model="accountId"
        v-model:signing-in="signingIn"
        :accounts="accounts"
        :missing="missingName"
        :disabled="busy"
        @signed-in="signedIn"
      />
      <KeepAlive>
        <NewAgentOptions
          v-if="chat"
          :key="JSON.stringify([chat.instanceId, chatFolder])"
          ref="agent"
          :allow-roles="!preset"
          :requirement="requirement"
          :instance-id="chat.instanceId"
          :initial-folder="chatFolder"
          :allow-create="canCreate"
          @create="worktreeChoice = NEW_WORKTREE"
        />
      </KeepAlive>
      <NativeNewWorktree
        v-if="provisionTarget"
        :provider="provisionTarget.instanceId"
        :info="worktreeInfo"
        :request="requestedWorktree()"
        v-model:base="worktreeBase"
        v-model:pending="pending"
        @use="chooseWorktree"
        @back="worktreeChoice = NO_WORKTREE"
      />
      <SessionStartApproval
        v-model="confirmed"
        v-else
        :incompatible="templateIncompatible"
        :label="confirmLabel"
        :invalid="invalidTerminal"
      />
      <template v-if="background">
        <NewSessionSummary v-if="ticket" v-model="optionsOpen" :option-summary="optionSummary" :bypass="bypass" />
        <NewSessionSettings
          v-show="optionsOpen"
          v-model:model="input.model"
          v-model:effort="input.effort"
          v-model:profile="input.profile"
          :provider-id="input.providerId"
          :options="options"
          :picked-profile="pickedProfile"
          :bypass="bypass"
        />
        <NewSessionWorkContexts v-model="input.workContexts" :provider-id="input.providerId" :disabled="locked" />
      </template>

      <label class="field">
        <NewSessionCaption v-bind="promptCaption" />
        <textarea v-model="input.prompt" :readonly="locked" :rows="rows" :autofocus="!designSystem"></textarea>
      </label>

      <div v-if="linkField" class="field" :inert="locked">
        <span class="caption"
          >{{ t.sessionDialogs.newSession.link }} <small>{{ t.sessionDialogs.newSession.optional }}</small></span
        >
        <LinkSearch ref="linkSearch" v-model="link" />
      </div>

      <!-- Nur wenn die Session das Ticket nach rechts bringt (`sessionMove`). -->
      <label v-if="ticket?.moveTo" class="move-ticket">
        <input v-model="moveTicket" type="checkbox" :disabled="locked" />
        {{ t.workflow.start.move(ticket.moveTo.title) }}
      </label>

      <SessionStartFolder
        v-if="!native"
        ref="folderSearch"
        v-model="input.folder"
        :key="kind"
        v-model:choice="worktreeChoice"
        v-model:base="worktreeBase"
        :info="worktreeInfo"
        :folders="folders"
        :environment-name="environmentName"
        :direct="direct"
        :direct-folder="directFolder"
        :linked="directLink"
        :failure="directFailure"
      />
    </div>

    <NewSessionActions
      :show-reset="showReset"
      :preparing="preparing"
      :start-blocked="startBlocked"
      :start-hint="blockedReason"
      :start-label="startLabel"
      :enter-shortcut="shortcut.label('Enter')"
      :full-pending="fullPending"
      @confirm-full="confirmFull"
      @cancel-full="cancelFull"
      @reset="reset"
      @cancel="$emit('cancel')"
      @submit="submit"
    />
  </ModalDialog>
</template>

<style scoped>
/* Rahmen, Kopf und Knopfleiste: `modal-dialog` in styles/dialogs.css; Felder: `form-dialog` in styles/forms.css. */
.new-session-dialog {
  width: min(640px, calc(100vw - 24px));
  overflow: hidden;
}

.new-session-dialog[open] {
  display: flex;
  flex-direction: column;
}

.fields {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
  gap: 10px;
  padding: 14px 16px;
}

.heading-text {
  min-width: 0;
}

/* Zeile unter dem Titel: `.subtitle` in styles/dialogs.css, hier enger und fett. */
.subtitle {
  margin: 2px 0 0;
  font-weight: 600;
}

.move-ticket {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Aussehen der Felder: styles/fields.css. */
textarea,
.new-session-dialog :deep(input[type='text']) {
  width: 100%;
}
</style>
