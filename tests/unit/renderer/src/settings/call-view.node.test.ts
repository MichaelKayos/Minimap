/**
 * Reine Logik des Teils „Aufruf“ (cli-aufrufe/10): Wege je Anbieter, Name, Zustand und Bedienelement eines Eintrags,
 * Wörter der Vorschau, Eingabe der Zusatzargumente, Zeilen der Zusatzvariablen ohne geheime Werte (Q22),
 * nur lesende Wege (Q19) und der feste Modus auf `--bg` (Q28).
 */
import { describe, expect, it } from 'vitest'
import { CLI_CALL_PATHS, cliCallPath } from '@src/shared/cli-calls/catalog'
import { PROGRAM_PROVIDERS } from '@src/shared/cli-calls/overrides'
import { previewProfiles } from '@src/shared/cli-calls/profile-preview'
import type { CallEntry } from '@src/shared/cli-calls/types'
import { cliCallMessages } from '@src/shared/i18n/cli-calls'
import {
  editorOf,
  entryName,
  entryState,
  fixedState,
  joinWords,
  keyParts,
  lockedEntries,
  pathName,
  pathsOf,
  rowsOf,
  settablePath,
  shownWord,
  splitWords,
  textOf,
  variableLink,
  variableName,
  variablesOf,
  wordParts
} from '@src/renderer/src/settings/call-view'

const entry = (path: string, id: string): CallEntry => {
  const found = cliCallPath(path)?.entries.find((candidate) => candidate.id === id)
  if (!found) throw new Error(`${path} ${id}`)
  return found
}

describe('Wege je Anbieter (Q19)', () => {
  it('zeigt jeden Weg der drei Anbieter, auch Proben, Befehle der Sessions und Kontingent, und keinen von Minimap', () => {
    const shown = PROGRAM_PROVIDERS.flatMap(pathsOf).map((path) => path.id)
    expect(shown).toEqual(CLI_CALL_PATHS.filter((path) => path.provider !== 'minimap').map((path) => path.id))
    expect(shown).toEqual(expect.arrayContaining(['claude.probe', 'claude.sessions', 'claude.quota', 'codex.probe']))
  })

  it('hat für jeden gezeigten Weg einen Namen in de und en', () => {
    for (const language of ['de', 'en'] as const) {
      const names = cliCallMessages[language].cliCalls.view.paths
      for (const path of PROGRAM_PROVIDERS.flatMap(pathsOf)) expect(pathName(names, path), path.id).not.toBe(path.id)
    }
    expect(pathName(cliCallMessages.de.cliCalls.view.paths, cliCallPath('claude.probe')!)).toBe('Proben')
  })

  it('macht Wege ohne einstellbaren Eintrag nur lesend', () => {
    expect(settablePath(cliCallPath('claude.chat')!)).toBe(true)
    expect(settablePath(cliCallPath('claude.sessions')!)).toBe(false)
    expect(settablePath(cliCallPath('antigravity.probe')!)).toBe(false)
  })
})

describe('Einträge', () => {
  it('nennt Flag, -c, --settings und Variable wie in der Befehlszeile', () => {
    expect(entryName(entry('claude.chat', 'setting-sources'))).toBe('--setting-sources')
    expect(entryName(entry('claude.chat', 'disable-all-hooks'))).toBe('--settings disableAllHooks')
    expect(entryName(entry('codex.chat', 'config.windows.sandbox'))).toBe('-c windows.sandbox')
  })

  it('bricht lange Schlüssel nur nach einem Punkt um, nicht mitten im Wort', () => {
    expect(keyParts('-c model_providers.openai_chatgpt_plan.request_max_retries')).toEqual([
      '-c model_providers.',
      'openai_chatgpt_plan.',
      'request_max_retries'
    ])
    expect(keyParts('--setting-sources')).toEqual(['--setting-sources'])
    expect(keyParts('-c windows.sandbox').join('')).toBe('-c windows.sandbox')
  })

  it('hat Vorgabe, geändert und entfernt als Zustand', () => {
    expect(entryState(undefined)).toBe('default')
    expect(entryState('absent')).toBe('removed')
    expect(entryState({ value: 'x' })).toBe('changed')
    expect(entryState('present')).toBe('changed')
  })

  it('wählt Schalter, Haken mit Wert oder Textfeld nach der Vorgabe', () => {
    expect(editorOf(entry('claude.chat', 'safe-mode'))).toBe('switch')
    expect(editorOf(entry('claude.chat', 'disable-all-hooks'))).toBe('boolean')
    expect(editorOf(entry('claude.chat', 'setting-sources'))).toBe('text')
    expect(textOf({ value: ['a', 'b'] })).toBe('a b')
    expect(textOf('present')).toBe('')
  })

  it('zeigt den Modus auf --bg als fest, auf dem Terminal je Aufruf (Q28)', () => {
    const background = lockedEntries(previewProfiles('claude.background', {}))
    expect(background.has('permission-mode')).toBe(true)
    expect(fixedState(entry('claude.background', 'permission-mode'), background)).toBe('fixed')
    const terminal = lockedEntries(previewProfiles('claude.terminal', {}))
    expect(fixedState(entry('claude.terminal', 'permission-mode'), terminal)).toBe('perCall')
  })
})

describe('Wörter', () => {
  it('setzt Platzhalter und Gekürztes leiser', () => {
    expect(wordParts('-c')).toEqual([{ text: '-c', kind: 'plain' }])
    expect(wordParts('model="<model>"')).toEqual([
      { text: 'model="', kind: 'plain' },
      { text: '<model>', kind: 'placeholder' },
      { text: '"', kind: 'plain' }
    ])
    expect(wordParts('mma_…')).toEqual([{ text: 'mma_…', kind: 'secret' }])
  })

  it('zeigt Wörter wie in der Shell, Platzhalter ohne Anführungszeichen', () => {
    expect(shownWord('')).toBe("''")
    expect(shownWord('<model>')).toBe('<model>')
    expect(shownWord('{"a":1}')).toBe(`'{"a":1}'`)
    expect(shownWord("it's")).toBe("'it'\\''s'")
  })

  it('trennt die Eingabe der Zusatzargumente in Wörter und zurück', () => {
    expect(splitWords('--add-dir "../mit leer" \'x y\' --flag')).toEqual(['--add-dir', '../mit leer', 'x y', '--flag'])
    expect(splitWords(joinWords(['a b', '', '--c']))).toEqual(['a b', '', '--c'])
  })

  it.each([
    ['-c \'x="a b"\'', ['-c', 'x="a b"']],
    ['--flag="a b" --x=\'c d\'', ['--flag=a b', '--x=c d']],
    ['--dir C:\\Mein\\Ordner\\ "C:\\Mit Leer\\"', ['--dir', 'C:\\Mein\\Ordner\\', 'C:\\Mit Leer\\']],
    ['a""b "" \'\'', ['ab', '', '']],
    ['5" don\'t', ['5"', "don't"]],
    ['  ', []]
  ])('trennt %s wie eine Shell, den Rückstrich wörtlich', (typed, expected) => {
    expect(splitWords(typed)).toEqual(expected)
  })

  it.each([
    ['x="a b"', `'x="a b"'`],
    ["it's", `"it's"`],
    ['--add-dir', '--add-dir'],
    ['C:\\a\\b', 'C:\\a\\b'],
    [`"a'`, `'"'"a'"`]
  ])('schreibt das Wort %s als %s', (word, typed) => {
    expect(joinWords([word])).toBe(typed)
  })

  it('ergibt jede Folge aus Buchstabe, Leerraum, Anführungszeichen, Rückstrich und = wieder', () => {
    const signs = ['a', ' ', '"', "'", '\\', '=']
    let words = ['']
    for (let length = 0; length < 4; length++)
      words = ['', ...words.flatMap((word) => signs.map((sign) => word + sign))]
    for (const word of words) expect(splitWords(joinWords([word, 'x', word])), word).toEqual([word, 'x', word])
    expect(splitWords(joinWords(words))).toEqual(words)
  })
})

describe('Zeilen der Zusatzvariablen (Q22)', () => {
  const saved = [
    { name: 'OFFEN', value: 'sichtbar' },
    { name: 'API_KEY', secret: true as const, set: true }
  ]

  it('liest geheime Zeilen ohne Wert, mit gesetzt', () => {
    expect(rowsOf(saved)).toEqual([
      { name: 'OFFEN', value: 'sichtbar', secret: false },
      { name: 'API_KEY', value: '', secret: true, keep: 'API_KEY', set: true }
    ])
  })

  it('behält einen geheimen Wert ohne Eingabe, ersetzt ihn mit Eingabe und übergeht leere Zeilen', () => {
    const rows = rowsOf(saved)
    expect(variablesOf(rows)).toEqual([
      { name: 'OFFEN', value: 'sichtbar' },
      { name: 'API_KEY', secret: true, keep: 'API_KEY' }
    ])
    rows[1]!.name = 'NEU'
    rows[1]!.value = 'anders'
    rows.push({ name: '', value: '', secret: false })
    expect(variablesOf(rows)).toEqual([
      { name: 'OFFEN', value: 'sichtbar' },
      { name: 'NEU', value: 'anders', secret: true }
    ])
  })

  it('macht aus einer offenen Zeile, die geheim wird, eine mit Wert', () => {
    const rows = rowsOf(saved)
    rows[0]!.secret = true
    expect(variablesOf(rows)[0]).toEqual({ name: 'OFFEN', value: 'sichtbar', secret: true })
  })
})

describe('Benutzte Vorlagenvariablen (Q23)', () => {
  it('nennt eine Variable in der Sprache der App und führt zu Vorlagen', () => {
    expect(variableName('project', 'de')).toBe('{{projekt}}')
    expect(variableName('project', 'en')).toBe('{{project}}')
    expect(variableLink('project')).toEqual({ section: 'workflow-templates', setting: 'variable-project' })
  })
})
