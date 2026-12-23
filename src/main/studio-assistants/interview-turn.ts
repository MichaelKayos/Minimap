import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import { interviewReply, type Interview, type Initiative } from '../../shared/contract/interviews'
import { fillPlaceholders, type PromptTextOf } from '../../shared/prompts/text-of'
import { readOnlyReply, type ReplyPorts } from '../providers'

/** Persona und Anweisung je Initiative aus dem Katalog der Prompttexte (cli-aufrufe/22). */
const personas = { alex: 'studio.persona.alex', robin: 'studio.persona.robin', sam: 'studio.persona.sam' } as const
const instructions = {
  ask: 'studio.interview.ask',
  note: 'studio.interview.note',
  active: 'studio.interview.active'
} as const
function interviewPrompt(texts: PromptTextOf, talk: Interview, initiative: Initiative, critique: boolean) {
  const { values, turns, question, actor } = talk
  return [
    'Minimap: studio-interview',
    fillPlaceholders(texts('studio.interview'), { persona: texts(personas[actor]) }),
    texts(critique ? 'studio.interview.critique' : instructions[initiative]),
    texts('studio.interview.shape'),
    JSON.stringify({ values, question, turns: turns.slice(-8) })
  ].join('\n')
}
const schema = v.pipe(v.string(), v.parseJson(), interviewReply)
export async function interviewTurn(
  ports: ReplyPorts & { promptText: PromptTextOf },
  path: AbsolutePath,
  talk: Interview,
  initiative: Initiative,
  signal: AbortSignal,
  critique: boolean
) {
  const output = await readOnlyReply(
    ports,
    path,
    'studio-interview',
    interviewPrompt(ports.promptText, talk, initiative, critique),
    signal
  )
  if ('reason' in output) return output
  const parsed = v.safeParse(schema, output.body)
  if (!parsed.success) return { reason: 'invalid' } as const
  if (initiative === 'ask' && !critique) parsed.output.notes = []
  return { reply: parsed.output }
}
