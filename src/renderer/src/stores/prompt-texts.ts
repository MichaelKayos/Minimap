import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { Language } from '../../../shared/i18n'
import type { PromptTextView } from '../../../shared/prompts/prompt-file'
import { viewTexts, type PromptTextOf } from '../../../shared/prompts/text-of'
import type { PromptTextId } from '../../../shared/prompts/texts/ids'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { latest } from '../util/latest'
import { orUnsaved } from '../util/or-unsaved'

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

  const next = latest()
  /** Das zuletzt begonnene Lesen; Speichern wartet darauf. */
  let reading: Promise<void> | undefined

  async function read(isLast: () => boolean): Promise<void> {
    const reply = await Promise.resolve()
      .then(() => api.prompts.texts())
      .catch(() => undefined)
    if (reply?.texts && isLast()) views.value = reply.texts
  }

  const load = (): Promise<void> => (reading = read(next()))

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
   * Schreibt und kehrt erst zurück, wenn die Texte neu gelesen sind: Die Meldung `prompts.changed` kommt vor der
   * Antwort und hat das Lesen schon begonnen; nur ohne sie liest der Store selbst. Eine Ausnahme ist `unsaved`.
   */
  async function written(write: () => Promise<Written>): Promise<Written> {
    const before = reading
    const reply = await orUnsaved(write)
    if (!('reason' in reply)) await (reading === before ? load() : reading)
    return reply
  }

  /** Überschreibt einen Text in einer Sprache (cli-aufrufe/25); ein Grund (`OVERRIDE_REASONS`) kommt unverändert zurück. */
  const save = (id: PromptTextId, language: Language, text: string): Promise<Written> =>
    written(() => api.prompts.setOverride({ id, language, text }))

  /** Setzt einen Text in einer Sprache auf die Vorgabe zurück. */
  const reset = (id: PromptTextId, language: Language): Promise<Written> =>
    written(() => api.prompts.resetOverride({ id, language }))

  return { textsOf, textsReady, allViews, load, save, reset }
})
