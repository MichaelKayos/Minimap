/**
 * Eigenschaften der Schreibweise für die Shell (testarchitektur/76): Eine Shell liest
 * `pathsForShell` als genau die übergebenen Pfade, jeden als ein Wort, und
 * nichts darin löst etwas aus. Die Shells sind hier kleine Leser nach ihren
 * Regeln (unabhängig von `quotePath` geschrieben); die Eigenschaft ist nur so
 * gut wie diese Leser. Was ein Leser nicht sicher versteht, gilt als Fehler.
 * Fester `seed`: Jeder Lauf prüft dieselben Fälle.
 */
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { pathsForShell, quotePath, UNSAFE_IN_TERMINAL, type QuoteStyle } from '@src/shared/terminal/shell-quote'

const params = { seed: 115, numRuns: 400 }

/** Ein Leser: die Wörter der Eingabe, oder `undefined`, wenn die Shell darin etwas auslösen würde. */
type Reader = (input: string) => string[] | undefined

/** Sammelt Wörter; `undefined` heißt: Die Eingabe enthält etwas, das die Shell auslöst. */
class Words {
  readonly done: string[] = []
  current: string | undefined
  add(text: string): void {
    this.current = (this.current ?? '') + text
  }
  end(): void {
    if (this.current !== undefined) this.done.push(this.current)
    this.current = undefined
  }
}

/** POSIX-Shells: In `'…'` gilt nichts; außerhalb nimmt `\` das nächste Zeichen wörtlich. */
const readPosix: Reader = (input) => {
  const words = new Words()
  for (let at = 0; at < input.length; at++) {
    const char = input[at]!
    if (char === ' ') words.end()
    else if (char === '\\' && at + 1 < input.length) words.add(input[++at]!)
    else if (char === "'") {
      const close = input.indexOf("'", at + 1)
      if (close < 0) return undefined
      words.add(input.slice(at + 1, close))
      at = close
    } else if (/[\w./:-]/.test(char)) words.add(char)
    else return undefined
  }
  words.end()
  return words.done
}

/** fish: In `'…'` sind nur `\'` und `\\` Escapes, jeder andere `\` bleibt stehen. */
const readFish: Reader = (input) => {
  const words = new Words()
  for (let at = 0; at < input.length; at++) {
    const char = input[at]!
    if (char === ' ') words.end()
    else if (char === "'") {
      const close = readFishQuoted(input, at, words)
      if (close === undefined) return undefined
      at = close
    } else if (/[\w./:-]/.test(char)) words.add(char)
    else return undefined
  }
  words.end()
  return words.done
}

/** fish, `'…'` ab dem öffnenden Zeichen bei `at`: die Stelle des schließenden, oder `undefined`. */
function readFishQuoted(input: string, at: number, words: Words): number | undefined {
  words.add('')
  for (at++; input[at] !== "'"; at++) {
    if (at >= input.length) return undefined
    const next = input[at + 1]
    if (input[at] === '\\' && (next === "'" || next === '\\')) words.add(input[++at]!)
    else words.add(input[at]!)
  }
  return at
}

const POWERSHELL_QUOTES = '"“”„'
/** PowerShell: `"…"` endet an jedem doppelten Anführungszeichen; `` ` `` schützt, `$` löst aus. */
const readPowerShell: Reader = (input) => {
  const words = new Words()
  for (let at = 0; at < input.length; at++) {
    const char = input[at]!
    if (char === ' ') words.end()
    else if (POWERSHELL_QUOTES.includes(char)) {
      const close = readPowerShellQuoted(input, at, words)
      if (close === undefined) return undefined
      at = close
    } else return undefined
  }
  words.end()
  return words.done
}

/** PowerShell, `"…"` ab dem öffnenden Zeichen bei `at`: die Stelle des schließenden, oder `undefined`. */
function readPowerShellQuoted(input: string, at: number, words: Words): number | undefined {
  words.add('')
  for (at++; !POWERSHELL_QUOTES.includes(input[at] ?? '"'); at++) {
    const inner = input[at]!
    if (powerShellTriggers(inner, input[at + 1])) return undefined
    words.add(inner === '`' ? input[++at]! : inner)
  }
  return closesWord(input, at) ? at : undefined
}

/** Ob PowerShell in `"…"` an `inner` etwas auslöst: `$`, oder `` ` `` vor einem Sonderzeichen. */
function powerShellTriggers(inner: string, next: string | undefined): boolean {
  // `0 `a `b `e `f `n `r `t `u{…} `v sind Sonderzeichen, kein wörtliches Zeichen.
  return inner === '$' || (inner === '`' && /^[0abefnrtuv]$/.test(next ?? '0'))
}

/** Ob bei `at` ein schließendes Zeichen steht, auf das das Ende oder ein Leerzeichen folgt. */
const closesWord = (input: string, at: number) => at < input.length && (input[at + 1] ?? ' ') === ' '

/**
 * `cmd.exe`, dann das Programm: `cmd` wechselt an `"` zwischen innen und außen;
 * außen nimmt `^` das nächste Zeichen wörtlich, innen löst `%` aus. Was übrig
 * bleibt, zerlegt das Programm nach den Regeln von `CommandLineToArgvW`.
 */
const readCmd: Reader = (input) => {
  let line = ''
  let quoted = false
  for (let at = 0; at < input.length; at++) {
    const char = input[at]!
    if (!quoted && char === '^') {
      if (at + 1 >= input.length) return undefined
      line += input[++at]
      continue
    }
    if (char === '"') quoted = !quoted
    else if (cmdTriggers(char, quoted)) return undefined
    line += char
  }
  return quoted ? undefined : argvOf(line)
}

/** Ob `cmd` an diesem Zeichen etwas auslöst: innen nur `%`, außen auch `&|<>()!`. */
const cmdTriggers = (char: string, quoted: boolean) => (quoted ? char === '%' : /[%&|<>()!]/.test(char))

/** `CommandLineToArgvW`: `2n` Backslashes vor `"` werden `n` und wechseln, `2n+1` werden `n` und ein `"`. */
function argvOf(line: string): string[] {
  const words = new Words()
  let quoted = false
  for (let at = 0; at < line.length; at++) {
    const char = line[at]!
    if (char === '\\') {
      const after = readBackslashes(line, at, words)
      at = after.at
      if (after.toggles) quoted = !quoted
    } else if (char === '"') {
      words.add('')
      quoted = !quoted
    } else if (char === ' ' && !quoted) words.end()
    else words.add(char)
  }
  words.end()
  return words.done
}

/** Backslashes ab `at`: die Stelle des letzten gelesenen Zeichens und ob ein `"` danach die Anführung wechselt. */
function readBackslashes(line: string, at: number, words: Words): { at: number; toggles: boolean } {
  const run = /^\\+/.exec(line.slice(at))![0].length
  const last = at + run - 1
  if (line[last + 1] !== '"') {
    words.add('\\'.repeat(run))
    return { at: last, toggles: false }
  }
  words.add('\\'.repeat(Math.floor(run / 2)))
  if (run % 2) words.add('"')
  return { at: last + 1, toggles: run % 2 === 0 }
}

const readers: Record<QuoteStyle, Reader> = {
  posix: readPosix,
  fish: readFish,
  powershell: readPowerShell,
  cmd: readCmd
}

/** Zeichen, die in Shells etwas bedeuten, gehäuft; dazu beliebige. */
const shellChar = fc.oneof(
  fc.string({ unit: 'binary', minLength: 1, maxLength: 1 }),
  fc.constantFrom(...` '"\`$\\%^&|<>()!;#*?[]{}~=“”„‘’`.split(''), '\\\\', '$(', '`n', '%PATH%', '\\%')
)
const paths = fc.string({ unit: shellChar, maxLength: 16 })
/** Unter Windows (`cmd`) kann ein Pfad `"*?<>|` nicht enthalten. */
const windowsPaths = paths.map((path) => path.replace(/["*?<>|]/g, '_'))

/** Was `pathsForShell` übrig lässt. */
const kept = (list: readonly string[]) => list.filter((path) => path !== '' && !UNSAFE_IN_TERMINAL.test(path))

describe.each(['posix', 'fish', 'powershell'] as const)('Pfade für %s', (style) => {
  it('liest jeden übrigen Pfad als genau ein Wort zurück', async () => {
    await fc.assert(
      fc.property(fc.array(paths, { maxLength: 4 }), (list) => {
        const input = pathsForShell(style, list)
        const expected = kept(list)
        if (expected.length === 0) {
          expect(input).toBeUndefined()
          return
        }
        expect(readers[style](input ?? '')).toEqual(expected)
        expect(UNSAFE_IN_TERMINAL.test(input ?? '')).toBe(false)
      }),
      params
    )
  })
})

describe('Pfade für cmd', () => {
  it('liest jeden übrigen Pfad als genau ein Wort zurück, auch für das Programm', async () => {
    await fc.assert(
      fc.property(fc.array(windowsPaths, { maxLength: 4 }), (list) => {
        const input = pathsForShell('cmd', list)
        const expected = kept(list)
        if (expected.length === 0) {
          expect(input).toBeUndefined()
          return
        }
        expect(readCmd(input ?? '')).toEqual(expected)
      }),
      params
    )
  })
})

describe('Gegenbeispiele aus den Eigenschaften (testarchitektur/76)', () => {
  // Geprüft am 2026-12-18 mit cmd.exe unter Windows 11 und einem Programm, das seine Argumente ausgibt.
  it('cmd: verdoppelt einen Backslash vor %, sonst liest das Programm \\" als Anführungszeichen', () => {
    expect(quotePath('cmd', 'C:\\dir\\%x')).toBe('"C:\\dir\\\\"^%"x"')
    expect(readCmd(quotePath('cmd', 'C:\\dir\\%x'))).toEqual(['C:\\dir\\%x'])
  })
})
