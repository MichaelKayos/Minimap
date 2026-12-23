/**
 * Das Workflow-Board, seine Session-Vorlagen: die Dateien aus
 * `.minimap/templates/` und dem lokalen Ordner, der eingebaute Satz, welche
 * ein Einstieg anbietet, der gefüllte Prompt, und Vorlagen schreiben
 * (session-templates/03).
 */
import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import { sessionMove } from '../../../shared/workflow/board'
import { adoptsConfigPrompts, builtinTemplates as builtinSet } from '../../../shared/workflow/builtin-templates'
import type { Ticket } from '../../../shared/workflow/model'
import { fillWorktreePlaceholders } from '../../../shared/git/worktree-agent'
import { fillPrompt, freeSessionPrompt, type PromptSubject } from '../../../shared/workflow/prompt'
import { fillBausteine } from '../../../shared/template-variables/bausteine'
import {
  defaultFor,
  mergeTemplates,
  templatesFor,
  templateTarget,
  type SeedEntry,
  type SessionTemplate,
  type TemplateContent,
  type TemplateDeleteResult,
  type TemplateEntry,
  type TemplateFileOrigin,
  type TemplateLists,
  type TemplateWriteResult
} from '../../../shared/workflow/templates'
import { api } from '../app/api'
import { currentLanguage } from '../composables/use-i18n'
import { errorText } from '../errors/readable-error'
import type { TemplateChoice } from '../workflow/template-picker'
import { useWorkflowStateStore } from './workflow-state'
import { usePromptTextsStore } from './prompt-texts'

/**
 * Eine Anfrage an Vorlagen, die selbst scheiterte: Der Router hat den Fehler
 * protokolliert, die Oberfläche sagt nur, dass es nicht ging (reliability/09).
 */
const requestFailed = { kind: 'failed', reason: 'failed', entry: '' } as const

export const useWorkflowTemplatesStore = defineStore('workflow-templates', () => {
  const state = useWorkflowStateStore()
  const promptTexts = usePromptTextsStore()

  /**
   * Die Session-Vorlagen aus `.minimap/templates/` und den lokalen, getrennt
   * nach Herkunft, wie der Hauptprozess sie liest (session-templates/03).
   */
  const templateLists = shallowRef<TemplateLists>({ repo: [], local: [], invalid: [] })
  /** Bei gleicher ID gilt die lokale. Nur Dateien; die eingebauten stehen in `builtinTemplates`. */
  const templates = computed(() => mergeTemplates(templateLists.value.repo, templateLists.value.local))
  /**
   * Der eingebaute Satz (Herkunft `builtin`): gilt für Einstiege, die keine
   * Datei-Vorlage anbietet (`builtinTemplates`, in der Sprache der App).
   */
  const builtinTemplates = computed<SessionTemplate[]>(() =>
    state.config
      ? // Sobald eine Datei-Vorlage einen Einstieg der übernehmenden Vorgaben anbietet, sind die alten Prompts der Konfiguration keine Quelle mehr.
        builtinSet(currentLanguage(), state.config, adoptsConfigPrompts(templates.value))
      : []
  )
  /** Die Vorlagen, die ein Einstieg anbietet, nach ID. */
  const templatesOf = (entry: TemplateEntry): SessionTemplate[] =>
    templatesFor(templates.value, entry, builtinTemplates.value)
  /** Die Standard-Vorlage eines Einstiegs, `undefined`, wenn er nichts anbietet. */
  const defaultTemplate = (entry: TemplateEntry): SessionTemplate | undefined =>
    defaultFor(templates.value, entry, builtinTemplates.value)
  /** Wohin ein Ticket beim Start mit der Vorlage wandert; `''`: Es bleibt stehen. Ohne Konfiguration nirgends hin. */
  const templateTargetOf = (template: Pick<SessionTemplate, 'target'>): string =>
    state.config ? templateTarget(template, state.config) : ''
  /**
   * Füllt den Text einer Vorlage mit Konfiguration und Sprache der App, für Vorschau und Start.
   * Eine Session ohne Feature braucht keine Konfiguration: Die Datei kommt auch ohne sie in den Prompt.
   * Ebenso ein Worktree (worktree-management/10): nur Name, Branch und Basis.
   * Bausteine (`{{baustein:…}}`) mit den wirksamen Prompttexten, auch überschriebenen (cli-aufrufe/23).
   */
  const fillTemplate = (text: string, subject: PromptSubject): string => {
    const texts = promptTexts.textsOf(currentLanguage())
    return subject.kind === 'session'
      ? freeSessionPrompt(text, subject.file, texts)
      : subject.kind === 'worktree'
        ? fillWorktreePlaceholders(text, subject.worktree, texts)
        : state.config
          ? fillPrompt(text, subject, state.config, currentLanguage(), texts)
          : text
  }
  /** Nur die Bausteine, für eine Vorlage ohne Gegenstand („Clickdummy“ im Studio). */
  const fillBlocksOf = (text: string): string => fillBausteine(text, promptTexts.textsOf(currentLanguage()))
  /** Der Prompt zum Start: der geänderte Text wörtlich, sonst die Vorlage gefüllt. */
  const promptOf = (choice: TemplateChoice, subject: PromptSubject): string =>
    choice.text ?? fillTemplate(choice.template.prompt, subject)
  /** Wohin ein Ticket beim Start mit dieser Vorlage wandert, mit den Regeln von `sessionMove`; `undefined`: Es bleibt. */
  const moveOf = (
    ticket: Pick<Ticket, 'status' | 'stage'>,
    template: Pick<SessionTemplate, 'target'>
  ): string | undefined => (state.config ? sessionMove(ticket, state.config, templateTargetOf(template)) : undefined)
  /** Das Ticket als Gegenstand des Prompts, mit seinem Feature. */
  const ticketSubject = (ticket: Ticket): PromptSubject => ({
    kind: 'ticket',
    ticket,
    feature: state.features.find(({ id }) => id === ticket.feature)
  })

  /**
   * Alt+Klick auf einen Start-Knopf (session-templates/11): die Standard-Vorlage
   * des Einstiegs mit `withOptions`, wie „Mit Optionen…“ im Auswahldialog.
   * Zusätzlich zum sichtbaren Weg, nicht statt seiner.
   */
  function optionsChoice(entry: TemplateEntry): TemplateChoice | undefined {
    const template = defaultTemplate(entry)
    return template && { template, withOptions: true }
  }

  /**
   * Schreibt eine Vorlage ins Repository oder lokal. `hash`: `null` legt nur
   * an, ein Kennzeichen schreibt nur über diesen Stand, ohne wird ersetzt. Den
   * neuen Stand bringt `templatesChanged`.
   */
  async function saveTemplate(
    origin: TemplateFileOrigin,
    id: string,
    template: TemplateContent,
    hash?: string | null
  ): Promise<TemplateWriteResult> {
    try {
      return await api.workflow.saveTemplate({ origin, id, template, ...(hash === undefined ? {} : { hash }) })
    } catch {
      // Die Anfrage selbst scheiterte; der Router hat den Fehler protokolliert.
      return requestFailed
    }
  }

  /**
   * Legt den eingebauten Satz als Dateien an (Reiter „Vorlagen“): `repo` nach
   * `.minimap/templates/`, `local` in den lokalen Ordner. Vorhandene Dateien
   * bleiben unangetastet. Liefert je Vorlage, was geschah (`create`/`skip`
   * mit Grund); den neuen Stand bringt `templatesChanged`.
   */
  async function seedTemplates(
    origin: TemplateFileOrigin
  ): Promise<{ ok: true; entries: SeedEntry[] } | { ok: false; message: string }> {
    try {
      return { ok: true, entries: await api.workflow.seedTemplates({ origin }) }
    } catch (error) {
      return { ok: false, message: errorText(error) }
    }
  }

  /** Was `seedTemplates` täte, ohne zu schreiben (Vorschau vor dem Anlegen). */
  async function planTemplates(
    origin: TemplateFileOrigin
  ): Promise<{ ok: true; entries: SeedEntry[] } | { ok: false; message: string }> {
    try {
      return { ok: true, entries: await api.workflow.planTemplates({ origin }) }
    } catch (error) {
      return { ok: false, message: errorText(error) }
    }
  }

  /** Löscht eine Vorlage; mit `hash` nur, wenn die Datei noch diesen Stand hat. */
  async function deleteTemplate(origin: TemplateFileOrigin, id: string, hash?: string): Promise<TemplateDeleteResult> {
    try {
      return await api.workflow.deleteTemplate({ origin, id, ...(hash === undefined ? {} : { hash }) })
    } catch {
      // Die Anfrage selbst scheiterte; der Router hat den Fehler protokolliert.
      return requestFailed
    }
  }

  return {
    templateLists,
    templates,
    builtinTemplates,
    templatesOf,
    defaultTemplate,
    templateTargetOf,
    fillTemplate,
    fillBlocksOf,
    promptOf,
    moveOf,
    ticketSubject,
    optionsChoice,
    saveTemplate,
    deleteTemplate,
    seedTemplates,
    planTemplates
  }
})
