/**
 * Die Prompttexte für die Anbieter im Zusammenbau (cli-aufrufe/15). Aus `host-parts.ts` gelöst.
 */
import type { PromptTextOf } from '../../shared/prompts/text-of'
import type { AppParts } from './app-parts'

/** Die Prompttexte der App mit eingesetzten Bausteinen, für jeden Anbieter dieselben; ohne Dienst keine. */
export const promptsOf = (prompts: Parameters<AppParts['logged']>[5]): PromptTextOf | undefined =>
  prompts && ((id) => prompts().filled(id))
