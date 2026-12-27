/** Wer eine Fähigkeit anbietet (erweiterungen/26, Entscheidung 5, Kriterium 6). */
import { describe, expect, it } from 'vitest'
import { chooseProviders } from '@src/shared/capabilities/choose'

const rules = { eins: 'one', viele: 'many' } as const
const offering = (id: string, ...capabilities: string[]) => ({ id, capabilities })

describe('chooseProviders (erweiterungen/26)', () => {
  it('ein Anbieter: der erste der Liste gilt, der zweite steht zurück', () => {
    const chosen = chooseProviders([offering('a', 'eins'), offering('b', 'eins')], new Set(['a', 'b']), rules)
    expect(chosen.providers.get('eins')).toEqual(['a'])
    expect(chosen.standingBy).toEqual(new Map([['b', ['eins']]]))
  })

  it('ist der erste aus, gilt der zweite, ohne Eintrag unter standingBy', () => {
    const chosen = chooseProviders([offering('a', 'eins'), offering('b', 'eins')], new Set(['b']), rules)
    expect(chosen.providers.get('eins')).toEqual(['b'])
    expect(chosen.standingBy.size).toBe(0)
  })

  it('bei „viele“ gelten alle, in der Folge der Liste', () => {
    const chosen = chooseProviders([offering('a', 'viele'), offering('b', 'viele')], new Set(['a', 'b']), rules)
    expect(chosen.providers.get('viele')).toEqual(['a', 'b'])
    expect(chosen.standingBy.size).toBe(0)
  })

  it('ohne Anbieter leer; unbekannte Namen zählen nicht', () => {
    expect(chooseProviders([], new Set(), rules).providers.size).toBe(0)
    expect(chooseProviders([offering('a', 'fremd')], new Set(['a']), rules).providers.size).toBe(0)
  })

  it('dieselbe id zweimal zählt einmal und steht nie hinter sich selbst zurück', () => {
    const chosen = chooseProviders([offering('a', 'eins'), offering('a', 'eins')], new Set(['a']), rules)
    expect(chosen.providers.get('eins')).toEqual(['a'])
    expect(chosen.standingBy.size).toBe(0)
  })

  it('ohne Regeln gilt der Katalog des Kerns', () => {
    const chosen = chooseProviders(
      [offering('inbox', 'agent-directory'), offering('probe', 'agent-directory')],
      new Set(['inbox', 'probe'])
    )
    expect(chosen.providers.get('agent-directory')).toEqual(['inbox'])
    expect(chosen.standingBy.get('probe')).toEqual(['agent-directory'])
  })
})
