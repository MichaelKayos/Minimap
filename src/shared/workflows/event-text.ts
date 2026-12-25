/**
 * Fremder Text aus einem Ereignis in einem Auftrag (workflows/74): Branchnamen, Labels und die Werte eigener Ereignisse
 * der Erweiterungen. Git, GitHub und Erweiterungen erlauben darin Zeichen, die eine Shell auswertet, und geschrieben hat
 * ihn irgendwer: Ein Agent oder Skript, das ihn in einen Befehl setzt, führte ihn aus. Pfade der eigenen Umgebung prüft
 * das hier nicht: Klammern wie in `(gruppe)` und `[id]` sind darin üblich.
 */
import type { HoldReason, WorkflowRun } from './journal'
import { foreignText } from './trigger-events'
import { triggerOf } from './triggers'

/** Was Bash, PowerShell oder `cmd` auswerten; PowerShell nimmt auch typografische Anführungszeichen. */
const SHELL = new Set('$`;|&()<>{}[]"\'‘’‚‛“”„!%*?~^\\')

/** Umlaute, `/`, `:`, `-`, `_`, `.`, `,`, `#`, `+` und `@` gehen. */
const plain = (text: string): boolean => [...text].every((char) => !SHELL.has(char))

/** Ob der Name auch ohne Anführungszeichen ein einziges Wort bleibt. */
const plainBranch = (name: string): boolean => plain(name) && !/\s/.test(name)

/** Ein Label darf Leerzeichen haben („good first issue“), aber keinen Umbruch. */
const plainWords = (text: string): boolean => plain(text) && !/[^\S ]/.test(text)

type UnsafeText = Extract<HoldReason, 'branch-name' | 'event-text'>

function unsafe(event: string, field: string, value: unknown): UnsafeText | undefined {
  const kind = foreignText(event, field)
  if (typeof value !== 'string' || !kind) return undefined
  if (kind === 'branch') return plainBranch(value) ? undefined : 'branch-name'
  return plainWords(value) ? undefined : 'event-text'
}

/**
 * Der Grund, wenn dem Lauf ein Text mitgegeben ist, der in keinen Auftrag darf. Das gilt auch, wenn ein Mensch ihn neu
 * startet oder abzweigt: Die Werte des Ereignisses gehen mit, das Vorkommnis nicht.
 */
export function unsafeText({
  definition,
  checkpoints
}: Pick<WorkflowRun, 'definition' | 'checkpoints'>): UnsafeText | undefined {
  const trigger = triggerOf(definition)
  if (trigger?.kind !== 'event') return undefined
  const values = checkpoints.at(-1)?.state.values ?? {}
  const found = Object.entries(trigger.inputs ?? {}).map(([name, source]) =>
    unsafe(trigger.event, source, values['start.' + name])
  )
  return found.find((reason) => reason)
}
