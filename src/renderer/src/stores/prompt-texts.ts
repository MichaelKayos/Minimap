import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { Language } from '../../../shared/i18n'
import type { PromptTextView } from '../../../shared/prompts/prompt-file'
import { viewTexts, type PromptTextOf } from '../../../shared/prompts/text-of'
import type { PromptTextId } from '../../../shared/prompts/texts/ids'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'

/** Antwort von Speichern und Zurücksetzen: gespeichert oder ein Grund aus dem Vertrag `prompts`. */
type Written = Awaited<ReturnType<typeof api.prompts.setOverride>>

/**
 * Die wirksamen Prompttexte für Vorlagen, die die Oberfläche füllt (cli-aufrufe/23): Bausteine `{{baustein:…}}` in
 * Sitzungsvorlagen nehmen sie, mit den Abweichungen des Nutzers. Gelesen beim ersten Gebrauch aus dem Vertrag
 * `prompts.texts`, neu nach jedem `prompts.changed`; bis dahin oder wenn das Lesen scheitert gelten die Vorgaben.
 * Die Texte sind reaktiv: Eine Vorschau folgt einer Abweichung, die eben ankam.
 */
export const usePromptTextsStore = defineStore('prompt-texts', () => {
  const views = shallowRef<readonly PromptTextView[]>([])

  async function load(): Promise<void> {
    const read = await Promise.resolve()
      .then(() => api.prompts.texts())
      .catch(() => undefined)
    if (read?.texts) views.value = read.texts
  }

  let first: Promise<void> | undefined
  const follow = followOnce(() => {
    first = load()
    return [api.prompts.onChanged(() => void load())]
  })

  /** Die Texte in `language`; beim ersten Aufruf beginnt das Lesen. */
  function textsOf(language: Language): PromptTextOf {
    follow()
    return viewTexts(views.value, language)
  }

  /**
   * Die Texte in `language`, sobald das erste Lesen fertig ist: für Prompts, die beim Öffnen einmal entstehen
   * (Dokument-Prüfprompt, Frage zum Dokument, Auftrag einer PR-Prüfung; cli-aufrufe/22). Scheitert das Lesen, gelten
   * die Vorgaben; nie eine Ausnahme.
   */
  async function textsReady(language: Language): Promise<PromptTextOf> {
    follow()
    await first
    return textsOf(language)
  }

  /** Alle Sichten beider Sprachen, für den Reiter „Prompt-Texte“ (cli-aufrufe/25); beginnt das Lesen wie `textsOf`. */
  function allViews(): readonly PromptTextView[] {
    follow()
    return views.value
  }

  /**
   * Überschreibt einen Text in einer Sprache (cli-aufrufe/25); gespeichert liest der Store neu. Ein Grund kommt
   * unverändert zurück (`OVERRIDE_REASONS` oder `unsaved`).
   */
  async function save(id: PromptTextId, language: Language, text: string): Promise<Written> {
    const reply = await api.prompts.setOverride({ id, language, text })
    if (!('reason' in reply)) await load()
    return reply
  }

  /** Setzt einen Text in einer Sprache auf die Vorgabe zurück; zurückgesetzt liest der Store neu. */
  async function reset(id: PromptTextId, language: Language): Promise<Written> {
    const reply = await api.prompts.resetOverride({ id, language })
    if (!('reason' in reply)) await load()
    return reply
  }

  return { textsOf, textsReady, allViews, load, save, reset }
})
