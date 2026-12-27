/**
 * Zustände und Randfälle des Clickdummys cli-aufrufe/24. Ein Zustand setzt den Inhalt von `prompts.json` im falschen
 * Hauptprozess (`daten.ts`), wählt Text und Sprache und tippt, wo ein Grund erst beim Speichern entsteht
 * (`placeholder-missing`, `placeholder-unknown`, `locked-part`, `too-large`), den Text wie ein Nutzer und drückt
 * „Speichern“ (`Vorlagen.vue`). Die Gründe entstehen in `checkOverride` (`src/shared/prompts/catalogue.ts`).
 */
import type { EdgeCase } from '@clickdummy/kit'
import type { Language } from '@src/shared/i18n'
import { PROMPT_CATALOGUE } from '@src/shared/prompts/catalogue'
import { PROMPT_TEXT_IDS, type PromptTextId } from '@src/shared/prompts/texts/ids'
import type { DataScenario, PromptFile } from './daten'

export interface Scenario {
  label: string
  /** Der Reiter; ohne Angabe „Prompt-Texte“. */
  tab?: 'templates' | 'prompts' | 'variables'
  select: PromptTextId
  /** Die Sprache des Texts; ohne Angabe die der App. */
  language?: Language
  data?: DataScenario
  /** Was der Zustand in das Feld tippt und speichert. */
  type?: string
  /** Was der Zustand in den Filter tippt. */
  filter?: string
  /** Klappt die Vorgabe unter dem Text auf. */
  openDefault?: true
}

const DE = PROMPT_CATALOGUE.texts.de
const EN = PROMPT_CATALOGUE.texts.en

/** Eine Abweichung, deren Vorgabe noch gilt. */
const own = (id: PromptTextId, language: Language, text: string) => ({
  [id]: { [language]: { text, base: PROMPT_CATALOGUE.texts[language][id] } }
})

const ASSIGNMENT = 'Auftrag von {{from}}, bitte knapp beantworten:'

/** Die Vorgabe der Prüfung vor einer neuen Minimap-Fassung: Die heutige weicht ab, die Abweichung bleibt. */
const OLD_REVIEW = DE['review.independent'].replace(
  'Als binary markierte Dateien sind nicht gezeigt; nenne sie unter unchecked.',
  'Binärdateien fehlen; nenne sie unter unchecked.'
)

const file = (texts: PromptFile['texts']): DataScenario => ({ file: { texts } })

export const SCENARIOS: Record<string, Scenario> = {
  vorgabe: { label: 'Vorgabe (Agenten-Turn, Deutsch)', select: 'turn.decision' },
  geaendert: {
    label: 'Geändert (Inbox: Auftrag, Deutsch)',
    select: 'inbox.section.assignment',
    data: file(own('inbox.section.assignment', 'de', ASSIGNMENT)),
    openDefault: true
  },
  'vorgabe-geaendert': {
    label: '„Vorgabe geändert“ (Unabhängige Prüfung)',
    select: 'review.independent',
    data: file({
      'review.independent': {
        de: { text: OLD_REVIEW + ' Nenne höchstens zehn Beobachtungen.', base: OLD_REVIEW }
      }
    }),
    openDefault: true
  },
  englisch: {
    label: 'Je Sprache: Englisch geändert, Deutsch Vorgabe',
    select: 'turn.decision',
    language: 'en',
    data: file(own('turn.decision', 'en', EN['turn.decision'] + ' Keep the body under five sentences.'))
  },
  'placeholder-missing': {
    label: 'Platzhalter fehlt (placeholder-missing)',
    select: 'inbox.section.assignment',
    type: 'Auftrag:'
  },
  'placeholder-unknown': {
    label: 'Platzhalter unbekannt (placeholder-unknown)',
    select: 'inbox.section.assignment',
    type: 'Auftrag von {{from}} zu {{ticket}}:'
  },
  'locked-part': {
    label: 'Gesperrter Teil geändert (locked-part)',
    select: 'turn.decision',
    type: DE['turn.decision'].replace('reply, no_reply, delegate', 'reply, delegate')
  },
  'too-large': {
    label: 'Zu lang (too-large, Grenze 4000)',
    select: 'review.independent',
    type: DE['review.independent'] + ' Nenne zu jeder Beobachtung Datei, Zeile und Anlass.'.repeat(80)
  },
  gesperrt: { label: 'Ganz gesperrt (block.untrusted)', select: 'block.untrusted' },
  filter: { label: 'Filter „inbox“', select: 'inbox.frame', filter: 'inbox' },
  vorlagen: { label: 'Reiter „Vorlagen“', select: 'turn.decision', tab: 'templates' }
}

export const states: Record<string, string> = Object.fromEntries(
  Object.entries(SCENARIOS).map(([name, scenario]) => [name, scenario.label])
)

/** Lastdaten: jeder dritte Text deutsch geändert, jeder fünfte englisch, jeder einundzwanzigste deutsch mit geänderter Vorgabe. */
export const LOAD: PromptFile['texts'] = Object.fromEntries(
  PROMPT_TEXT_IDS.filter((id) => !PROMPT_CATALOGUE.specs[id].fixed).flatMap((id, index) => {
    const entry: Partial<Record<Language, { text: string; base: string }>> = {}
    if (index % 3 === 0) entry.de = { text: DE[id] + ' Kurz.', base: index % 7 === 0 ? DE[id] + '.' : DE[id] }
    if (index % 5 === 0) entry.en = { text: EN[id] + ' Briefly.', base: EN[id] }
    return Object.keys(entry).length ? [[id, entry]] : []
  })
)

export const edgeCases: Record<string, EdgeCase> = {
  'nicht-gespeichert': { label: 'prompts.json von neuerer Fassung (unsaved)' }
}

export const hint =
  'Zustände wählen Text und Sprache. Speichern und Zurücksetzen gehen durch den echten Katalog ' +
  '(src/shared/prompts/: checkOverride, prompt-file); Gründe entstehen beim Speichern, Schreibzugriffe stehen im ' +
  'Protokoll. Die gesperrten Teile darunter folgen dem Entwurf beim Tippen. Lastdaten: viele Abweichungen in beiden ' +
  'Sprachen. Randfall: Speichern ergibt „nicht gespeichert“.'
