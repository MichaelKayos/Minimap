/**
 * Bausteine des Prompt-Katalogs in Vorlagen (cli-aufrufe/23, ADR 0046): `{{baustein:<name>}}` in einer Sitzungs- oder
 * Setup-Vorlage nimmt den wirksamen Text eines Prompttexts, mit den Abweichungen des Nutzers. Welche Namen es gibt,
 * sagt die geschlossene Tafel `BAUSTEINE`; ein anderer Name bleibt stehen wie eine unbekannte Variable.
 *
 * Die Texte kommen als `PromptTextOf` in den Kontext der Ersetzung (`TemplateContext.texts`): im Hauptprozess aus dem
 * Dienst der Prompttexte, in der Oberfläche aus dem Vertrag `prompts.texts`, sonst die Vorgaben (`catalogueTexts`).
 * Ohne Texte bleibt ein Baustein stehen; die Funktionen in `workflow/prompt.ts` und `setup/` nehmen darum ohne
 * Angabe die Vorgaben ihrer Sprache. Ein eingesetzter Text wird nicht noch einmal gelesen.
 */
import type { PromptTextOf } from '../prompts/text-of'
import type { PromptTextId } from '../prompts/texts/ids'
import { placeholderPattern } from './grammar'

const PREFIX = 'baustein:'

/** Name eines Bausteins in Vorlagen → Kennung im Katalog der Prompttexte. */
export const BAUSTEINE = {
  'claude-md-zuerst': 'block.claude-md-zuerst',
  'claude-md-und-agents': 'block.claude-md-und-agents',
  'eine-frage': 'block.eine-frage',
  warten: 'block.warten',
  bericht: 'block.bericht',
  'autopilot-worktree': 'block.autopilot-worktree',
  zusatzaenderungen: 'delivery.explain-changes',
  'fremde-daten': 'block.untrusted'
} as const satisfies Record<string, PromptTextId>

const isBaustein = (name: string): name is keyof typeof BAUSTEINE => Object.hasOwn(BAUSTEINE, name)

/** Der Text zu `baustein:<name>`; `undefined` für jeden anderen Namen. */
export function bausteinText(name: string, texts: PromptTextOf): string | undefined {
  if (!name.startsWith(PREFIX)) return undefined
  const baustein = name.slice(PREFIX.length)
  return isBaustein(baustein) ? texts(BAUSTEINE[baustein]) : undefined
}

/** Setzt nur die Bausteine ein, für einen Text ohne Gegenstand (Vorlage „Clickdummy“ im Studio). */
export const fillBausteine = (text: string, texts: PromptTextOf): string =>
  text.replace(placeholderPattern(), (whole, name: string) => bausteinText(name, texts) ?? whole)
