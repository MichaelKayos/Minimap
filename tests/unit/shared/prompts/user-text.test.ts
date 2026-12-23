/**
 * Nutzertext gleich für alle Anbieter (cli-aufrufe/19, Entscheidung P5): Jeder Kodierer, der Text des Nutzers an einen
 * Agenten gibt, formt ihn über `USER_TEXT`. Steuerzeichen werden entfernt, Windows-Zeilenenden werden `\n`; abgelehnt
 * wird nur Überlänge. Eingefügte Terminalausgabe (ESC, einzelnes CR, NUL) ergibt überall denselben Text. Ein Text nur
 * aus Leerraum geht durch, außer bei Claude (die Messages-API weist ihn ab) und beim Umlenken (nichts umzulenken).
 * Als Argument (cli-aufrufe/20) wird er kein Argument; die Antwort an eine Hintergrund-Session und die PTY lehnen ihn ab.
 */
import { describe, expect, it } from 'vitest'
import { composeTurnPrompt } from '@src/shared/prompts/compose'
import { claudeMessage } from '@src/shared/prompts/encode/claude'
import { codexSteerText, codexTurnItems } from '@src/shared/prompts/encode/codex'
import { antigravityInteractive } from '@src/shared/prompts/encode/antigravity'
import { ollamaUserText } from '@src/shared/prompts/encode/ollama'
import { backgroundReply, ptyText, terminalArgument } from '@src/shared/prompts/encode/terminal'
import { guardText, USER_TEXT } from '@src/shared/prompts/guards'
import type { PromptInput } from '@src/shared/prompts/input'

const pasted = '\u001b[32m✓\u001b[0m 3 Tests\r\n\u0000Fortschritt 10 %\rFortschritt 100 %\u0085\tfertig\r\n'
const expected = '[32m✓[0m 3 Tests\nFortschritt 10 %Fortschritt 100 %\tfertig\n'
const input = (text: string): PromptInput => ({ text, references: [], images: [], skills: [] })
const valueOf = (result: { value: string } | { reason: string }) =>
  'value' in result ? result.value : JSON.stringify(result)

/** Jeder Weg für Nutzertext an einen Agenten; ein neuer Kodierer gehört hier dazu. */
const encoders: Record<string, (text: string) => string> = {
  'Codex turn/start': (text) => {
    const result = codexTurnItems(input(text), [], new Map())
    return 'items' in result && result.items[0]?.type === 'text' ? result.items[0].text : JSON.stringify(result)
  },
  'Codex turn/steer': (text) => {
    const result = codexSteerText(text)
    return 'text' in result ? result.text : JSON.stringify(result)
  },
  'Claude nativer Chat': (text) => {
    const result = claudeMessage('sitzung', input(text), [])
    if ('reason' in result) return JSON.stringify(result)
    const line = JSON.parse(result.value) as { message: { content: { text: string }[] } }
    return line.message.content.at(-1)?.text ?? ''
  },
  Ollama: (text) => {
    const result = ollamaUserText(input(text), [])
    return 'text' in result ? result.text : JSON.stringify(result)
  },
  'Agenten-Turn (Claude, Antigravity)': (text) => {
    const result = composeTurnPrompt(text, 'Entscheidung', 'stdin-text')
    return 'value' in result ? result.value.slice('Entscheidung\n\n'.length) : JSON.stringify(result)
  },
  'Startprompt claude --bg und Codex-Terminal': (text) => valueOf(terminalArgument(text)),
  'Antwort an Hintergrund-Sessions': (text) => valueOf(backgroundReply(text)),
  'agy -i': (text) => valueOf(antigravityInteractive(text)),
  // Die PTY nimmt den Text ohne Rand (`app/workflow-session-delivery.ts`).
  'PTY-Übergabe': (text) => {
    const result = ptyText(text)
    return 'text' in result ? result.text + '\n' : JSON.stringify(result)
  }
}

/** Text nur aus Leerraum: ohne Eintrag geht er durch, sonst der erwartete Wert. */
const blank: Record<string, string> = {
  'Claude nativer Chat': '{"reason":"empty"}',
  'Codex turn/steer': '{"reason":"empty"}',
  'Startprompt claude --bg und Codex-Terminal': '',
  'Antwort an Hintergrund-Sessions': '{"reason":"empty"}',
  'agy -i': '',
  'PTY-Übergabe': '{"reason":"empty"}'
}

describe('USER_TEXT', () => {
  it('entfernt Steuerzeichen und macht aus Windows-Zeilenenden \\n', () => {
    const rules = { limit: 1000, unit: 'chars', overflow: 'refuse', ...USER_TEXT } as const
    expect(guardText(pasted, rules)).toEqual({ text: expected })
  })

  it.each(Object.entries(encoders))('%s formt Nutzertext gleich', (_, encode) => {
    expect(encode(pasted)).toBe(expected)
  })

  it.each(Object.entries(encoders))('%s: Text nur aus Leerraum', (name, encode) => {
    expect(encode(' \n')).toBe(blank[name] ?? ' \n')
  })
})
