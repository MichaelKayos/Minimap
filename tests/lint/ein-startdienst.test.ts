// Ein Startdienst (cli-aufrufe/52, ADR 0045): Im Hauptprozess setzt nur `src/main/cli-calls/` einen Aufruf zusammen,
// mit Abweichungen, Prüfung gegen die Hilfe, Programm und Umgebung. Adapter nehmen den vorbereiteten Aufruf
// (`CliCalls.prepare`). Die Vorschau setzt in `src/shared/cli-calls/preview.ts` zusammen, also außerhalb.
import { describe, expect, it } from 'vitest'
import { sources } from './quellen'

const SERVICE = 'src/main/cli-calls/'
/** Was einen Aufruf zusammensetzt oder seine Umgebung schichtet. */
const COMPOSERS = ['composeCall', 'composeFilled', 'composeProbe', 'launchEnvironment']
/**
 * Die Programmsuche (cli-aufrufe/49) liegt unter dem Startdienst: Er fragt sie nach Programm und Hilfe. Ihre Proben
 * `--version` und `--help` können ihn darum nicht selbst nehmen.
 */
const EXCEPTIONS = new Map([['src/main/adapters/agent-programs/index.ts', ['composeProbe', 'launchEnvironment']]])

/** Die verbotenen Namen, die `file` benutzt; Kommentare zählen nicht. */
function composersIn(file: string, text: string): string[] {
  if (!file.startsWith('src/main/') || file.startsWith(SERVICE)) return []
  const code = text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
  const allowed = EXCEPTIONS.get(file) ?? []
  return COMPOSERS.filter((name) => new RegExp('\\b' + name + '\\b').test(code) && !allowed.includes(name))
}

describe('Nur der Startdienst setzt Aufrufe zusammen (cli-aufrufe/52)', () => {
  it('kein Modul im Hauptprozess umgeht ihn', () => {
    expect(sources.flatMap(({ file, text }) => composersIn(file, text).map((name) => file + ' → ' + name))).toEqual([])
  })

  it('jede Ausnahme wird noch gebraucht', () => {
    for (const [file, names] of EXCEPTIONS) {
      const text = sources.find((source) => source.file === file)?.text ?? ''
      expect(names.filter((name) => !text.includes(name))).toEqual([])
    }
  })

  it('erkennt den Aufruf, auch unter neuem Namen; Kommentare, Dienst und Vorschau nicht', () => {
    const call = "import { composeCall as build } from '../../shared/cli-calls/compose'"
    expect(composersIn('src/main/adapters/probe.ts', call)).toEqual(['composeCall'])
    expect(composersIn('src/main/adapters/probe.ts', '/** Wie `composeCall`. */\n// composeCall')).toEqual([])
    expect(composersIn(SERVICE + 'prepare.ts', call)).toEqual([])
    expect(composersIn('src/shared/cli-calls/preview.ts', call)).toEqual([])
  })
})
