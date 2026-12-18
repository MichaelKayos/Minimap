<script setup lang="ts">
/**
 * Reiter „Vorlagen“ in „Workflow konfigurieren“
 * (.scratch/session-templates/issues/06-reiter-vorlagen.md): links die Liste
 * der Vorlagen mit Herkunft und Standard, rechts der Entwurf der gewählten.
 * Gespeichert wird je Vorlage in ihre Datei, erst auf „Vorlage speichern“
 * (Knopf im Fuß des Dialogs oder Strg/Cmd+Enter), nur über den gelesenen Stand:
 * Hat sich die Datei außerhalb geändert, sagt der Reiter es und lässt wählen.
 *
 * Gibt es noch keine Datei, stehen die eingebauten Vorgaben in der Liste;
 * „Vorlagen anlegen …“ legt sie als Dateien an, und eine einzelne bearbeitet
 * zu speichern legt nur sie an. Der Zustand steht in use-template-drafts.ts,
 * Regeln ohne Vue in template-form.ts.
 */
import { reactive, useTemplateRef } from 'vue'
import { MAX_TEMPLATE_DESCRIPTION, MAX_TEMPLATE_NAME, MAX_TEMPLATE_PROMPT } from '../../../../shared/workflow/templates'
import { useTemplateDrafts } from '../../composables/use-template-drafts'
import { makeDefault, toggleEntry } from '../../workflow/template-form'
import AppIcon from '../ui/AppIcon.vue'
import ConfigCodeText from './ConfigCodeText.vue'
import TemplateEntryRow from './TemplateEntryRow.vue'
import TemplateFileRow from './TemplateFileRow.vue'
import TemplateInvalidFiles from './TemplateInvalidFiles.vue'
import TemplateList from './TemplateList.vue'
import TemplateSeedSection from './TemplateSeedSection.vue'
import TemplateTargetField from './TemplateTargetField.vue'
import TemplateAgentField from './TemplateAgentField.vue'
import TemplateProviderFields from './TemplateProviderFields.vue'

const nameInput = useTemplateRef('nameInput')
/** Der Zustand des Reiters; `reactive`, damit die Vorlage seine Werte ohne `.value` liest und setzt. */
const raw = useTemplateDrafts(() => nameInput.value?.select())
const drafts = reactive(raw)

defineExpose({
  save: () => raw.save(),
  dirty: raw.dirty,
  canSave: raw.canSave,
  blocker: raw.blocker,
  busy: raw.busy,
  builtin: raw.isBuiltin
})
</script>

<template>
  <div class="config-templates">
    <p class="templates-intro">{{ drafts.words.intro }}</p>

    <!-- Nur Vorgaben: anlegen als Dateien, erst wählen, dann die Vorschau. -->
    <TemplateSeedSection
      v-if="!drafts.hasFiles"
      :busy="drafts.busy"
      :choosing="drafts.seedChoosing"
      :plan="drafts.seedPlan"
      @choose="drafts.seedChoosing = $event"
      @plan="drafts.planSeed"
      @cancel="
        drafts.seedPlan = undefined;
        drafts.seedChoosing = false
      "
      @seed="drafts.seed"
    />

    <div class="templates-body">
      <!-- Liste: ein Knopf je Vorlage, mit Herkunft und Standard. -->
      <div class="list-side">
        <h2 id="templates-list-heading" class="visually-hidden">{{ drafts.words.list }}</h2>
        <TemplateList
          :items="drafts.items"
          :selected="drafts.selected"
          :new-item="drafts.newItem"
          @choose="drafts.choose"
        />
        <p v-if="drafts.builtinRest" class="list-note">{{ drafts.words.builtinRest }}</p>
        <button type="button" class="button add" :disabled="drafts.busy" @click="drafts.request(drafts.openNew)">
          <AppIcon name="plus" /> {{ drafts.words.add }}
        </button>

        <TemplateInvalidFiles v-if="drafts.lists.invalid.length" :files="drafts.lists.invalid" />
      </div>

      <!-- Editor der gewählten Vorlage. -->
      <div class="editor">
        <div v-if="drafts.pending" class="note" role="alert">
          <span>{{ drafts.discardQuestion }}</span>
          <span class="note-actions">
            <button type="button" class="button quiet" @click="drafts.pending = undefined">
              {{ drafts.t.workflow.config.keepEditing }}
            </button>
            <button type="button" class="button danger" @click="drafts.discardAndGo">
              {{ drafts.t.workflow.config.discard }}
            </button>
          </span>
        </div>
        <div v-if="drafts.conflict" class="note" role="alert">
          <span>{{ drafts.conflictText }}</span>
          <span class="note-actions">
            <button type="button" class="button quiet" :disabled="drafts.busy" @click="drafts.reload">
              {{ drafts.words.reload }}
            </button>
            <button type="button" class="button" :disabled="drafts.cannotOverwrite" @click="drafts.overwrite">
              {{ drafts.words.overwrite }}
            </button>
          </span>
        </div>
        <div v-if="drafts.seedAsk" class="note" role="alert" aria-labelledby="templates-seed-ask">
          <span id="templates-seed-ask">{{ drafts.seedAskText }}</span>
          <span class="note-actions">
            <button type="button" class="button quiet" :disabled="drafts.busy" @click="drafts.seedAsk = undefined">
              {{ drafts.words.seedAskCancel }}
            </button>
            <button type="button" class="button" :disabled="drafts.busy" @click="drafts.save('no')">
              {{ drafts.words.seedAskNo }}
            </button>
            <button type="button" class="button primary" :disabled="drafts.busy" @click="drafts.save('yes')">
              {{ drafts.words.seedAskYes }}
            </button>
          </span>
        </div>
        <p v-if="drafts.failure" class="error" role="alert">{{ drafts.failure }}</p>
        <p v-else-if="drafts.notice" class="saved-note" role="status">{{ drafts.notice }}</p>

        <p v-if="!drafts.draft" class="none">{{ drafts.words.none }}</p>
        <template v-else>
          <p v-for="note in drafts.quietNotes" :key="note" class="note quiet">{{ note }}</p>

          <label class="field">
            <span class="caption">{{ drafts.words.name }}</span>
            <input
              ref="nameInput"
              :value="drafts.draft.name"
              type="text"
              :maxlength="MAX_TEMPLATE_NAME"
              required
              :aria-invalid="drafts.problem === 'name'"
              @input="drafts.setName(($event.target as HTMLInputElement).value)"
            />
          </label>
          <label class="field">
            <span class="caption"
              >{{ drafts.words.description }} <small>{{ drafts.words.descriptionHint }}</small></span
            >
            <input
              :value="drafts.draft.description"
              type="text"
              :maxlength="MAX_TEMPLATE_DESCRIPTION"
              @input="drafts.edit({ ...drafts.draft, description: ($event.target as HTMLInputElement).value })"
            />
          </label>

          <TemplateAgentField :value="drafts.draft.agent" @change="drafts.edit({ ...drafts.draft, agent: $event })" />
          <fieldset class="field entries">
            <legend class="caption">{{ drafts.words.entries }}</legend>
            <TemplateEntryRow
              v-for="row in drafts.entryRows"
              :key="row.entry"
              :row="row"
              @toggle="drafts.edit(toggleEntry(drafts.draft, row.entry, $event))"
              @make-default="drafts.edit(makeDefault(drafts.draft, row.entry))"
            />
          </fieldset>

          <TemplateProviderFields
            :provider="drafts.draft.provider"
            :model="drafts.draft.model"
            @provider="drafts.setProvider"
            @model="drafts.setModel"
          />

          <div class="pair">
            <TemplateTargetField :target="drafts.draft.target" @change="drafts.setTarget" />
            <label class="field">
              <span class="caption">{{ drafts.words.storage }}</span>
              <select
                :value="drafts.draft.origin"
                @change="drafts.setOrigin(($event.target as HTMLSelectElement).value)"
              >
                <option value="repo">{{ drafts.words.storageRepo }}</option>
                <option value="local">{{ drafts.words.storageLocal }}</option>
              </select>
            </label>
          </div>

          <div class="field">
            <label class="caption" for="template-prompt">{{ drafts.words.prompt }}</label>
            <textarea
              id="template-prompt"
              class="prompt"
              :value="drafts.draft.prompt"
              rows="9"
              :maxlength="MAX_TEMPLATE_PROMPT"
              spellcheck="false"
              required
              :aria-invalid="drafts.problem === 'prompt'"
              aria-describedby="template-prompt-hint"
              @input="drafts.edit({ ...drafts.draft, prompt: ($event.target as HTMLTextAreaElement).value })"
            ></textarea>
            <small id="template-prompt-hint" class="prompt-hint">
              <ConfigCodeText v-slot="{ text }" :text="drafts.words.promptHint"><code>{{ text }}</code></ConfigCodeText>
            </small>
          </div>

          <TemplateFileRow
            :path="drafts.filePath(drafts.draft.origin, drafts.draft.id)"
            :removable="drafts.removable"
            :name="drafts.removeName"
            :confirming="drafts.confirmingRemove"
            :busy="drafts.busy"
            @confirm="drafts.confirmingRemove = $event"
            @remove="drafts.remove"
          />
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.config-templates {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  padding: 16px;
}

.templates-intro {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
}

/* Liste links, Editor rechts; schmal untereinander. */
.templates-body {
  container-type: inline-size;
  display: grid;
  grid-template-columns: minmax(180px, 230px) minmax(0, 1fr);
  gap: 16px;
}

@container (max-width: 599px) {
  .templates-body {
    grid-template-columns: minmax(0, 1fr);
  }
}

.list-side {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.list-note {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
}

.add {
  align-self: flex-start;
}

.editor {
  display: flex;
  flex-direction: column;
  gap: 11px;
  min-width: 0;
}

.none {
  margin: 0;
  color: var(--muted);
}

/* Hinweise: Fläche eine Stufe tiefer, wie im Dialog „Neues Feature“; keine Statusfarbe. */
.note {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 0;
  padding: 8px 12px;
  font-size: var(--text-s);
  line-height: 1.5;
  background: var(--inset);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.note.quiet {
  color: var(--muted);
  border-color: var(--line);
}

.note-actions {
  display: flex;
  gap: 8px;
}

.saved-note {
  margin: 0;
  font-size: var(--text-s);
}

.entries {
  margin: 0;
  padding: 0;
  border: 0;
}

.entries legend {
  margin-bottom: 4px;
  padding: 0;
}

.pair {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 11px 12px;
}

textarea.prompt {
  font-family: var(--mono);
  font-size: var(--text-m);
  line-height: 1.5;
}

small.prompt-hint {
  line-height: 1.8;
}

.prompt-hint code {
  padding: 0 4px;
  color: var(--text);
  font-size: var(--text-s);
  white-space: nowrap;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}
</style>
