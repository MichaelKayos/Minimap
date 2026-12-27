/**
 * Die neuen Texte der Fußzeile, de und en. Beim Bau ziehen sie in den Katalog
 * (`src/shared/i18n/<sprache>/environment.ts`, unter `sessionFooter`).
 */
import { useClickdummy } from '@clickdummy/kit'

const de = {
  label: 'Angaben zur Session',
  effort: (level: string) => `Aufwand ${level}`,
  clean: 'sauber',
  dirty: (count: number) => (count === 1 ? '1 geändert' : `${count} geändert`),
  ahead: (count: number) => `↑${count}`,
  subagents: (count: number) => (count === 1 ? '1 Subagent' : `${count} Subagents`),
  context: 'Kontext',
  tokens: (amount: string) => amount,
  sessionLimit: 'Session',
  weeklyLimit: 'Woche',
  runsOut: (time: string) => `noch ${time}`,
  resets: (when: string) => `bis ${when}`,
  cost: 'Kosten',
  board: (count: number) => `${count} zur Prüfung`,
  more: 'Mehr Angaben',
  less: 'Weniger Angaben'
}

const en: typeof de = {
  label: 'Session details',
  effort: (level) => `effort ${level}`,
  clean: 'clean',
  dirty: (count) => (count === 1 ? '1 changed' : `${count} changed`),
  ahead: (count) => `↑${count}`,
  subagents: (count) => (count === 1 ? '1 subagent' : `${count} subagents`),
  context: 'Context',
  tokens: (amount) => amount,
  sessionLimit: 'Session',
  weeklyLimit: 'Week',
  runsOut: (time) => `${time} left`,
  resets: (when) => `until ${when}`,
  cost: 'Cost',
  board: (count) => `${count} to review`,
  more: 'More details',
  less: 'Fewer details'
}

export type FooterTexts = typeof de

export function footerTexts(): FooterTexts {
  return useClickdummy().language === 'en' ? en : de
}
