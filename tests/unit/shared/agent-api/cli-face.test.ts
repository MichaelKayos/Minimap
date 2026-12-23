/**
 * Das CLI-Gesicht der Agenten-API (agenten-zugriff/16): Befehle und Flags aus dem Katalog, Lesen der Kommandozeile,
 * Ausgabe als Hülle oder Text, Exitcode je Klasse der Gründe, Sprache aus dem System.
 */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { AGENT_OPERATIONS } from '@src/shared/agent-api/catalog'
import {
  CLI_FIXED_FLAGS,
  cliCommands,
  cliHelp,
  cliLanguage,
  cliOutput,
  exitCodeOf,
  kebabOf,
  parseCli
} from '@src/shared/agent-api/cli-face'
import {
  AGENT_API_REASONS,
  AGENT_API_VERSION,
  defineOperation,
  type AgentOperation
} from '@src/shared/agent-api/define-operation'
import { refusedReply } from '@src/shared/agent-api/door-frames'
import { messagesFor } from '@src/shared/i18n'
import { EXAMPLE_OPERATIONS } from '@tests/support/agent-api-example'

const de = messagesFor('de').agentCli
const en = messagesFor('en').agentCli

const shown = defineOperation({
  id: 'view.show-more',
  useCase: 'test',
  access: 'view',
  effect: 'read',
  needsApp: true,
  input: v.object({
    windowId: v.optional(v.string()),
    full: v.optional(v.boolean()),
    side: v.optional(v.picklist(['left', 'right'])),
    pick: v.optional(v.array(v.string()))
  }),
  output: v.object({}),
  reasons: [],
  description: 'Shows more.'
})
const CATALOG = [...EXAMPLE_OPERATIONS, shown] as const
const snap = defineOperation({
  id: 'demo.snap',
  useCase: 'test',
  access: 'see',
  effect: 'read',
  needsApp: true,
  image: true,
  input: v.object({}),
  output: v.object({}),
  reasons: [],
  description: 'Takes a picture.'
})
const REAL: readonly AgentOperation[] = AGENT_OPERATIONS

describe('Befehle aus dem Katalog', () => {
  for (const [name, catalog] of [
    ['Beispielkatalog', CATALOG],
    ['echter Katalog', AGENT_OPERATIONS]
  ] as const) {
    it(`${name}: jede Operation hat genau einen Befehl, keiner mehr`, () => {
      const commands = cliCommands(catalog)
      expect(commands.map((command) => command.words.join('.'))).toEqual(catalog.map((operation) => operation.id))
      for (const operation of catalog) {
        expect(parseCli(catalog, [...operation.id.split('.'), '--help'])).toMatchObject({ kind: 'help' })
      }
    })

    it(`${name}: kein Feld einer Eingabe heißt wie ein festes Flag`, () => {
      for (const command of cliCommands(catalog)) {
        for (const flag of command.flags) expect(CLI_FIXED_FLAGS as readonly string[]).not.toContain(flag.name)
      }
    })
  }

  it('Flags kommen aus dem Eingabeschema, in Kebab-Schreibweise und mit Art', () => {
    const [echo, , more] = cliCommands(CATALOG)
    expect(echo?.flags).toEqual([
      { name: 'text', key: 'text', kind: 'string', required: true },
      { name: 'times', key: 'times', kind: 'integer', required: false }
    ])
    expect(more?.flags).toEqual([
      { name: 'window-id', key: 'windowId', kind: 'string', required: false },
      { name: 'full', key: 'full', kind: 'boolean', required: false },
      { name: 'side', key: 'side', kind: 'string', required: false, choices: ['left', 'right'] },
      { name: 'pick', key: 'pick', kind: 'json', required: false }
    ])
    expect(kebabOf('windowId')).toBe('window-id')
  })
})

describe('parseCli', () => {
  it('liest Befehl, Flags und die festen Flags, mit Wert getrennt oder mit =', () => {
    expect(parseCli(CATALOG, ['demo', 'echo', '--text', 'hallo welt', '--times=2', '--json'])).toMatchObject({
      kind: 'run',
      input: { text: 'hallo welt', times: 2 },
      json: true
    })
    expect(parseCli(CATALOG, ['view', 'show-more', '--full', '--window-id', 'w1', '--folder', 'sub'])).toMatchObject({
      kind: 'run',
      input: { full: true, windowId: 'w1' },
      folder: 'sub',
      json: false
    })
    expect(parseCli(CATALOG, ['view', 'show-more', '--pick', '["a"]', '--full=false'])).toMatchObject({
      input: { pick: ['a'], full: false }
    })
  })

  it('ein Schalter des Befehls vor dem Befehl nimmt das nächste Wort nicht als Wert, auch nach einem Flag mit Wert', () => {
    for (const argv of [
      ['--full', 'view', 'show-more'],
      ['--folder', 'sub', '--full', 'view', 'show-more'],
      ['--json', '--folder', 'sub', '--full', 'view', 'show-more', '--window-id', 'w1']
    ]) {
      expect(parseCli(CATALOG, argv), argv.join(' ')).toMatchObject({ kind: 'run', input: { full: true } })
    }
  })

  it('ein unbekannter Befehl ist unknown-operation, eine falsche Eingabe invalid-input', () => {
    expect(parseCli(CATALOG, ['demo', 'weg', '--json'])).toEqual({
      kind: 'refused',
      reason: 'unknown-operation',
      json: true
    })
    expect(parseCli(CATALOG, ['demo', 'echo', 'zu', 'viel'])).toMatchObject({ reason: 'unknown-operation' })
    for (const argv of [
      ['demo', 'echo'],
      ['demo', 'echo', '--text', 'a', '--times', 'zwei'],
      ['demo', 'echo', '--text', 'a', '--times', '0'],
      ['demo', 'echo', '--text', 'a', '--fremd', '1'],
      ['demo', 'echo', '--text', 'a', '--text', 'b'],
      ['demo', 'echo', '--text', 'a', '--folder'],
      ['demo', 'echo', '--text', 'a', '--json=ja'],
      ['view', 'show-more', '--pick', 'kein json'],
      ['view', 'show-more', '--side', 'oben']
    ]) {
      expect(parseCli(CATALOG, argv), argv.join(' ')).toMatchObject({ kind: 'refused', reason: 'invalid-input' })
    }
  })

  it('ohne Befehl und mit --help oder -h die Hilfe', () => {
    expect(parseCli(CATALOG, [])).toEqual({ kind: 'help' })
    expect(parseCli(CATALOG, ['--help'])).toEqual({ kind: 'help' })
    expect(parseCli(CATALOG, ['demo', 'echo', '-h'])).toMatchObject({
      kind: 'help',
      command: { words: ['demo', 'echo'] }
    })
  })

  it('eine Operation mit Bild verlangt --out, eine ohne nimmt es nicht an (agenten-zugriff/09)', () => {
    const catalog = [...CATALOG, snap] as const
    expect(parseCli(catalog, ['demo', 'snap', '--out', '-'])).toMatchObject({ kind: 'run', out: '-' })
    expect(parseCli(catalog, ['demo', 'snap', '--out=blick.png'])).toMatchObject({ kind: 'run', out: 'blick.png' })
    for (const argv of [
      ['demo', 'snap'],
      ['demo', 'snap', '--json'],
      ['demo', 'snap', '--out'],
      ['demo', 'peek', '--out', '-'],
      ['demo', 'peek', '--out', 'blick.png']
    ]) {
      expect(parseCli(catalog, argv), argv.join(' ')).toMatchObject({ kind: 'refused', reason: 'invalid-input' })
    }
    expect(parseCli(AGENT_OPERATIONS, ['view', 'capture'])).toMatchObject({ kind: 'refused', reason: 'invalid-input' })
    expect(parseCli(AGENT_OPERATIONS, ['view', 'capture', '--out', '-'])).toMatchObject({ kind: 'run' })
  })
})

describe('Ausgabe', () => {
  const ok = { apiVersion: AGENT_API_VERSION, ok: true as const, result: { said: 'hi' }, text: 'Was ich sehe' }

  it('mit --json eine Zeile Hülle auf stdout, ohne Textfassung', () => {
    expect(cliOutput(ok, true, de)).toMatchInlineSnapshot(`
      {
        "exitCode": 0,
        "stderr": "",
        "stdout": "{"apiVersion":"1.1","ok":true,"result":{"said":"hi"}}
      ",
      }
    `)
    expect(cliOutput(refusedReply('window-hidden'), true, de)).toMatchInlineSnapshot(`
      {
        "exitCode": 4,
        "stderr": "",
        "stdout": "{"apiVersion":"1.1","ok":false,"reason":"window-hidden"}
      ",
      }
    `)
  })

  it('ohne --json die Textfassung, ein Grund als Wort auf stderr', () => {
    expect(cliOutput(ok, false, de)).toMatchInlineSnapshot(`
      {
        "exitCode": 0,
        "stderr": "",
        "stdout": "Was ich sehe
      ",
      }
    `)
    expect(cliOutput(refusedReply('access-pending'), false, de).stderr).toBe('Zugriff angefragt (access-pending)\n')
    expect(cliOutput(refusedReply('app-not-running'), false, en).stderr).toBe(
      'Minimap is not running (app-not-running)\n'
    )
    expect(cliOutput(refusedReply('revision-changed'), false, de).stderr).toBe('Konflikt (revision-changed)\n')
    expect(cliOutput(refusedReply('ganz-neu'), false, de).stderr).toBe('ganz-neu (ganz-neu)\n')
  })

  it('Exitcode je Klasse: 0, 1 sonst, 2 Eingabe, 3 Zugriff, 4 nicht da, 5 App, 6 Konflikt', () => {
    const codes = Object.fromEntries(
      [
        'invalid-input',
        'unknown-operation',
        'no-caller',
        'access-pending',
        'outside-scope',
        'no-window',
        'not-found',
        'app-not-running',
        'server-disabled',
        'api-version-mismatch',
        'reply-too-large',
        'capture-failed',
        'operation-failed',
        'revision-changed'
      ].map((reason) => [reason, exitCodeOf(refusedReply(reason))])
    )
    expect(exitCodeOf(ok)).toBe(0)
    expect(codes).toEqual({
      'invalid-input': 2,
      'unknown-operation': 2,
      'no-caller': 3,
      'access-pending': 3,
      'outside-scope': 3,
      'no-window': 4,
      'not-found': 4,
      'app-not-running': 5,
      'server-disabled': 5,
      'api-version-mismatch': 5,
      'reply-too-large': 1,
      'capture-failed': 1,
      'operation-failed': 1,
      'revision-changed': 6
    })
  })

  it('jeder allgemeine Grund und jeder Grund einer Operation hat ein Wort in beiden Sprachen', () => {
    const reasons = new Set<string>([...AGENT_API_REASONS, ...REAL.flatMap((operation) => [...operation.reasons])])
    const words: readonly Readonly<Partial<Record<string, string>>>[] = [de.reasons, en.reasons]
    for (const reason of reasons) for (const language of words) expect(language[reason], reason).toBeTruthy()
    expect(Object.keys(en.reasons).sort()).toEqual(Object.keys(de.reasons).sort())
  })
})

describe('Hilfe', () => {
  it('nennt jeden Befehl mit seiner Beschreibung', () => {
    expect(cliHelp(EXAMPLE_OPERATIONS, en)).toMatchInlineSnapshot(`
      "Usage: minimap <area> <verb> [--json] [--folder <path>]

      Commands:
        demo echo  Echoes the text.
        demo peek  Looks at a window.

      Options:
        --json           Answer as one line of JSON
        --folder <path>  Folder of the call (default: working folder)
        --help           Help
      "
    `)
  })

  it('nennt für einen Befehl seine Flags', () => {
    const [echo] = cliCommands(EXAMPLE_OPERATIONS)
    expect(cliHelp(EXAMPLE_OPERATIONS, de, echo).split('\n')[0]).toBe(
      'Aufruf: minimap demo echo --text <string> [--times <integer>]'
    )
  })

  it('nennt für einen Befehl mit Bild --out (agenten-zugriff/09)', () => {
    const [command] = cliCommands([snap])
    const help = cliHelp([snap], en, command)
    expect(help.split('\n')[0]).toBe('Usage: minimap demo snap --out <file|->')
    expect(help).toContain('  --out <file|->   Image to this file, - for stdout\n')
    expect(cliHelp(EXAMPLE_OPERATIONS, en, cliCommands(EXAMPLE_OPERATIONS)[0])).not.toContain('--out')
  })

  it('ohne Operationen: keine', () => {
    expect(cliHelp([], de)).toContain('Befehle:\n  keine\n')
  })
})

describe('cliLanguage', () => {
  it('folgt dem System: LC_ALL, LC_MESSAGES, LANG, sonst Intl', () => {
    expect(cliLanguage({ LANG: 'de_DE.UTF-8' }, 'en-US')).toBe('de')
    expect(cliLanguage({ LC_ALL: 'en_US.UTF-8', LANG: 'de_DE.UTF-8' }, 'de-DE')).toBe('en')
    expect(cliLanguage({ LANG: 'C' }, 'de-DE')).toBe('de')
    expect(cliLanguage({}, 'en-GB')).toBe('en')
    expect(cliLanguage({ MINIMAP_LANGUAGE: 'en', LANG: 'de_DE' }, 'de-DE')).toBe('en')
  })
})
