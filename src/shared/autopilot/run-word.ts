import type { Messages } from '../i18n'
import type { AutopilotRunView } from './runs'

/** Das Ergebnis als Wort, nach einem Grenzstopp mit der Art der Grenze: „an Grenze gestoppt · Zeit“ (laufgrenzen/05). */
export function runWord(
  { autopilotRun, autopilotLimit }: Pick<Messages['status'], 'autopilotRun' | 'autopilotLimit'>,
  { result, limit }: Pick<AutopilotRunView, 'result' | 'limit'>
): string {
  const word = autopilotRun[result]
  return result === 'limit-stopped' && limit ? `${word} · ${autopilotLimit[limit]}` : word
}
