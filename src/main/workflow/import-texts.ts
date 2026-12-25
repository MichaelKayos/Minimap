/** Texte, die in die Dateien eines Imports und des Features „Ohne Feature“ gehen, in der Sprache der App. */
import { messagesFor, type Language } from '../../shared/i18n'
import { fileHeadings } from '../../shared/workflow/prompt'

export function importTexts(language: Language) {
  const words = messagesFor(language).workflow.requirementsImport
  return {
    withoutFeature: words.withoutFeature,
    file: { criteria: fileHeadings[language].criteria, ...words.file }
  }
}
