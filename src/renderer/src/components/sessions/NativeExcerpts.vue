<script setup lang="ts">
import { usePrEntry } from '../../composables/use-pr-entry'
/**
 * „Arbeitsstand aus Chat“ (M15, Ticket 59; Clickdummy „Aus Chat erstellen“): Auszüge wählen, Entwurf
 * prüfen und bearbeiten, anlegen. Danach lässt sich der neue Stand öffnen oder mit einem anderen
 * Agenten fortsetzen. Abbrechen und Schließen schreiben nichts; der Chat bleibt, wie er ist.
 */
import { computed } from 'vue'
import { usePrMessages } from '../../composables/use-pr-messages'
import { useNativeExcerpts, type ExcerptProps } from '../../composables/use-native-excerpts'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { ENTRY_LIMITS } from '../../../../shared/work-contexts/entries'
import { WORK_CONTEXT_LIMITS } from '../../../../shared/work-contexts/model'
import { TEMPLATES } from '../../../../shared/work-contexts/templates'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<ExcerptProps>()
const emit = defineEmits<{ close: []; handoff: [id: string] }>()
const prEntry = usePrEntry()
const messages = usePrMessages()
const t = computed(() => messages.value.nativeExcerpts)
const templates = computed(() => messages.value.workContextStructure.templates)
const actions = useSidebarActions()
const { excerpts, chosen, step, name, template, goal, busy, failed, created, ready, review, create } =
  useNativeExcerpts(props)
const close = () => emit('close')
async function open(id: string) {
  close()
  await actions.openWorkContext(id)
}
</script>
<template>
  <ModalDialog
    class="modal-dialog native-dialog excerpts"
    :aria-label="t.title"
    :busy="busy"
    return-focus
    @close="close"
  >
    <h2>{{ t.title }}</h2>
    <template v-if="step === 'choose'">
      <fieldset v-if="excerpts.length" class="choices">
        <legend>{{ t.choose }} · {{ t.selected(chosen.length) }}</legend>
        <label v-for="item in excerpts" :key="item.id" class="excerpt">
          <input v-model="chosen" type="checkbox" :value="item.id" />
          <span><b>{{ t[item.kind] }}</b> {{ item.text }}</span>
        </label>
      </fieldset>
      <p v-else role="status">{{ t.none }}</p>
      <div class="buttons">
        <button class="button quiet" type="button" @click="close">{{ t.cancel }}</button>
        <button class="button primary review" type="button" :disabled="!chosen.length" @click="review">
          {{ t.review }}
        </button>
      </div>
    </template>
    <form v-else-if="step === 'draft'" class="draft" @submit.prevent="create">
      <label
        >{{ t.name }}<input v-model="name" class="name" type="text" :maxlength="WORK_CONTEXT_LIMITS.title"
      /></label>
      <label
        >{{ messages.workContextStructure.template
        }}<select v-model="template">
          <option v-for="id in TEMPLATES" :key="id" :value="id">{{ templates[id] }}</option>
        </select></label
      >
      <label>{{ t.goal }}<textarea v-model="goal" class="goal" rows="8" :maxlength="ENTRY_LIMITS.text" /></label>
      <p v-if="failed" role="alert">{{ t.failed }}</p>
      <div class="buttons">
        <button class="button quiet" type="button" :disabled="busy" @click="close">{{ t.cancel }}</button>
        <button class="button" type="button" :disabled="busy" @click="step = 'choose'">{{ t.back }}</button>
        <button
          v-if="prEntry.available()"
          class="button"
          type="button"
          :disabled="!ready"
          @click="
            close();
            prEntry.begin({ title: name, prompt: goal })
          "
        >
          {{ messages.pullRequests.newWorkContext }}
        </button>
        <button class="button primary create" type="submit" :disabled="!ready">{{ t.create }}</button>
      </div>
    </form>
    <template v-else-if="created">
      <p role="status">{{ t.created(created.title) }}</p>
      <div class="buttons">
        <button class="button quiet" type="button" @click="close">{{ t.close }}</button>
        <button class="button open" type="button" @click="open(created.id)">{{ t.open }}</button>
        <button class="button primary handoff" type="button" @click="emit('handoff', created.id)">
          {{ t.handoff }}
        </button>
      </div>
    </template>
  </ModalDialog>
</template>
<style scoped src="./native-dialog.css"></style>
<style scoped>
.excerpts[open] {
  width: min(620px, 92vw);
}

.choices {
  border: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 4px;
  max-height: 50vh;
  overflow: auto;
}
.excerpt {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 6px;
  border-radius: var(--radius-m);
  background: var(--inset);
  white-space: pre-wrap;
  user-select: text;
}
.draft,
.draft label {
  display: grid;
  gap: 7px;
}
.draft input,
.draft select,
.draft textarea {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
}
p {
  color: var(--muted);
  margin: 0;
}
[role='alert'] {
  color: var(--red);
}
.buttons {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  flex-wrap: wrap;
}
</style>
