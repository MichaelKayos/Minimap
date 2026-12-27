<script setup lang="ts">
/**
 * „In neuem Chat fortsetzen“ aus einer Session, die man nur liest (remote-control/07): Teile ihres Verlaufs, Auftrag,
 * Ordner, Modell und Berechtigungen. Der neue Chat ist getrennt; an die Vorlage geht nichts. Scheitert der Start,
 * bleibt der Dialog mit allem stehen, was gewählt ist, und nennt den Grund.
 */
import { computed } from 'vue'
import type { Session } from '../../../../shared/session'
import type { HandoverParts } from '../../../../shared/sessions/session-handover'
import { useMessages } from '../../composables/use-i18n'
import { useSessionHandover } from '../../composables/use-session-handover'
import { providerName } from '../../sessions/session-identity'
import NativeStartAccess from '../dialogs/NativeStartAccess.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import SessionHandoverActions from './SessionHandoverActions.vue'

const props = defineProps<{ session: Session; provider: string }>()
const emit = defineEmits<{ close: [] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeContinuation)
const words = computed(() => t.value.fromSession)
const setup = computed(() => messages.value.sessionDialogs.newSession.chatWorktree)
const close = () => emit('close')
const {
  chat,
  draft,
  available,
  access,
  accessItems,
  accessDetail,
  folderItems,
  worktree,
  preparing,
  unprepared,
  busy,
  locked,
  ready,
  alert,
  startLabel,
  full,
  submit,
  skipSetup
} = useSessionHandover(props.session, props.provider, close)
const { connection, status, accessAction, model, models, check } = chat
const { approved, source, stopped, stop } = worktree
const { pending: fullPending, confirm: confirmFull, cancel: cancelFull } = full
const partNames: (keyof HandoverParts)[] = ['ask', 'latest', 'files']
/** Wer den Auftrag und die Zitate bekommt; steht über den Modellen. */
const recipient = computed(() => providerName(props.provider, messages.value.providerSettings))
const setupLabel = computed(() => [setup.value.setup, source.value].filter(Boolean).join(' '))
</script>

<template>
  <ModalDialog class="modal-dialog handover" :aria-label="t.title" :busy="busy" return-focus @close="close">
    <form @submit.prevent="submit">
      <h2>{{ t.title }}</h2>
      <fieldset :disabled="locked">
        <legend>{{ words.parts }}</legend>
        <p v-if="session.title">{{ session.title }}</p>
        <label v-for="part in partNames" :key="part" class="check">
          <input
            type="checkbox"
            :checked="draft.parts[part] && available[part]"
            :disabled="!available[part]"
            @change="draft.parts[part] = !draft.parts[part]"
          />{{ words.part[part] }}
        </label>
      </fieldset>
      <label
        ><span>{{ words.prompt }}</span
        ><textarea v-model="draft.prompt" rows="4" autofocus :readonly="locked" :placeholder="words.placeholder" />
      </label>
      <NativeStartAccess
        v-if="connection !== 'ready'"
        :status="status"
        :ready="false"
        :action="accessAction"
        :check-locked="busy"
        :can-disconnect="false"
        :locked="locked"
        @check="check"
      />
      <div class="row">
        <label
          ><span>{{ messages.nativeOptions.cwd }}</span
          ><select v-model="draft.folder" :disabled="locked">
            <option v-for="item in folderItems" :key="item.key" :value="item.key">{{ item.label }}</option>
          </select>
        </label>
        <label
          ><span>{{ messages.nativeOptions.model }}</span
          ><select v-model="model" :disabled="locked || !models.length">
            <optgroup :label="recipient">
              <option v-for="id in models" :key="id" :value="id">{{ id }}</option>
            </optgroup>
          </select>
        </label>
        <label
          ><span>{{ messages.nativeOptions.access }}</span
          ><select v-model="access" :disabled="locked || !accessItems.length">
            <option v-for="item in accessItems" :key="item.key" :value="item.key">{{ item.label }}</option>
          </select>
        </label>
      </div>
      <small v-if="accessDetail">{{ accessDetail }}</small>
      <div v-if="unprepared && approved">
        <p>{{ setupLabel }}</p>
        <pre>{{ approved.join('\n') }}</pre>
      </div>
      <p v-if="preparing" role="status">{{ setup.creating }}</p>
      <p v-if="alert" role="alert">{{ alert }}</p>
      <SessionHandoverActions
        :busy="busy"
        :preparing="preparing"
        :stopped="stopped"
        :unprepared="unprepared"
        :ready="ready"
        :confirming="!!fullPending"
        :label="startLabel"
        @cancel="close"
        @stop="stop"
        @skip-setup="skipSetup"
        @confirm-full="confirmFull"
        @cancel-full="cancelFull"
      />
    </form>
  </ModalDialog>
</template>

<style scoped>
.handover[open] {
  width: min(580px, 92vw);
  box-sizing: border-box;
  padding: 20px;
  overflow: auto;
}

form {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}

h2,
p {
  margin: 0;
}

h2 {
  font-size: var(--text-l);
}

p,
small {
  color: var(--muted);
  overflow-wrap: anywhere;
}

fieldset {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

fieldset p {
  flex-basis: 100%;
}

:is(legend, label > span) {
  display: block;
  margin-bottom: 5px;
  padding: 0;
  font-size: var(--text-m);
  font-weight: 600;
}

.check {
  display: flex;
  align-items: center;
  gap: 8px;
}

.check:has(:disabled) {
  color: var(--muted);
}

:is(textarea, select) {
  box-sizing: border-box;
  width: 100%;
}

.row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
}

pre {
  max-height: 12em;
  margin: 8px 0 0;
  padding: 10px;
  overflow: auto;
  background: var(--inset);
  white-space: pre-wrap;
  user-select: text;
}

[role='alert'] {
  color: var(--red);
}
</style>
