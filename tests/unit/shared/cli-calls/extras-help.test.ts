/**
 * Der Zustand jedes gespeicherten Zusatzarguments gegen die Hilfe der CLI (cli-aufrufe/10, Q9, Q18): ein Flag, das
 * `--help` nicht nennt, ist `flag-unknown` wie beim Start; ohne lesbare Hilfe ist jedes Flag „nicht prüfbar“. Werte,
 * Schlüssel hinter `-c` und Wege ohne Hilfe (Minimap) haben keinen Zustand.
 */
import { describe, expect, it } from 'vitest'
import { extraArgsProblem } from '@src/shared/cli-calls/extras'
import { extraStates } from '@src/shared/cli-calls/compose'
import { cliCallPath } from '@src/shared/cli-calls/catalog'

const CLAUDE_HELP = 'Usage: claude [options]\n  -r, --resume <id>\n  --add-dir <dirs...>\n  --verbose\n'

describe('Zustand der Zusatzargumente gegen --help (cli-aufrufe/10)', () => {
  it('nennt ein Flag, das die Hilfe nicht kennt, flag-unknown; Werte und bekannte Flags bleiben ohne Zustand', () => {
    expect(extraStates('claude.chat', ['--add-dir', '../docs', '--frei', '--verbose=1'], CLAUDE_HELP)).toEqual([
      null,
      null,
      'flag-unknown',
      null
    ])
  })

  it('stimmt mit der Prüfung beim Start überein', () => {
    const extra = ['--add-dir', '../docs', '--frei']
    expect(extraArgsProblem(cliCallPath('claude.chat')!, extra, CLAUDE_HELP)).toBe('flag-unknown')
    expect(extraStates('claude.chat', extra, CLAUDE_HELP)).toContain('flag-unknown')
  })

  it('ohne lesbare Hilfe ist jedes Flag nicht prüfbar, ein Wert nicht', () => {
    expect(extraStates('claude.chat', ['--add-dir', '../docs'], undefined)).toEqual(['unchecked', null])
  })

  it('der Schlüssel hinter -c prüft keine Hilfe', () => {
    expect(extraStates('codex.chat', ['-c', 'features.unified_exec=true'], 'Options:\n  -c, --config <k=v>\n')).toEqual(
      [null, null]
    )
  })

  it('Minimaps eigene Wege und unbekannte Wege haben keinen Zustand', () => {
    expect(extraStates('minimap.inbox', ['--frei'], undefined)).toEqual([null])
    expect(extraStates('kein.weg', ['--frei'], undefined)).toEqual([null])
  })
})
