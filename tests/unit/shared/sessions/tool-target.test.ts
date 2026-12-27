import { describe, expect, it } from 'vitest'
import { toolTarget } from '@src/shared/sessions/tool-target'

const target = (input: Record<string, unknown>, cwd?: string) => toolTarget(input, cwd)

describe('Ziel eines Werkzeug-Aufrufs (remote-control/05)', () => {
  it('nennt Datei, Befehl, Suchmuster oder Adresse', () => {
    expect(target({ file_path: '/a/b.ts', content: 'x' })).toBe('/a/b.ts')
    expect(target({ notebook_path: '/a/b.ipynb' })).toBe('/a/b.ipynb')
    expect(target({ command: 'npm test', description: 'Tests' })).toBe('npm test')
    expect(target({ pattern: 'foo\\(', path: '/a' })).toBe('foo\\(')
    expect(target({ url: 'https://example.org/a', prompt: 'x' })).toBe('https://example.org/a')
    expect(target({ query: 'vitest shard' })).toBe('vitest shard')
    expect(target({ path: '/a' })).toBe('/a')
  })

  it('nennt nichts, wenn nichts Bekanntes oder kein Text dasteht', () => {
    for (const input of [{}, { todos: [] }, { command: 5 }, { file_path: { a: 1 } }, { command: ' \n\t' }]) {
      expect(target(input), JSON.stringify(input)).toBeUndefined()
    }
    expect(target({ file_path: 7, command: 'ls' })).toBe('ls')
  })

  it('zeigt Pfade im Arbeitsordner relativ, andere ganz', () => {
    expect(target({ file_path: '/p/nord/src/a.ts' }, '/p/nord')).toBe('src/a.ts')
    expect(target({ file_path: '/p/nordlicht/a.ts' }, '/p/nord')).toBe('/p/nordlicht/a.ts')
    expect(target({ file_path: '/p/nord/../geheim.txt' }, '/p/nord')).toBe('/p/nord/../geheim.txt')
    expect(target({ path: '/p/nord' }, '/p/nord')).toBe('/p/nord')
    expect(target({ file_path: 'C:\\p\\nord\\src\\a.ts' }, 'C:\\p\\nord')).toBe('src/a.ts')
    expect(target({ command: '/p/nord/run.sh' }, '/p/nord')).toBe('/p/nord/run.sh')
  })

  it('macht eine Zeile daraus, ohne Steuerzeichen und unsichtbare Zeichen', () => {
    expect(target({ command: 'cd a &&\n\t npm test\u2028x' })).toBe('cd a && npm test x')
    expect(target({ command: 'echo \u001b[31mrot\u0000 \u202etxt' })).toBe('echo [31mrot txt')
  })

  it('maskiert ein Geheimnis, bevor es kürzt', () => {
    const key = `sk-${'aB3'.repeat(12)}`
    // Der Schlüssel liegt auf der Grenze: Erst gekürzt bliebe ein Rest, den kein Muster mehr erkennt.
    for (let before = 180; before <= 200; before++) {
      const shown = target({ command: `${'x'.repeat(before - 1)} ${key} ende` })!
      expect(shown, String(before)).not.toContain('sk-')
      expect(shown.length).toBeLessThanOrEqual(200)
    }
    expect(target({ command: `API_KEY=geheim123 npm start` })).toBe('API_KEY=••• npm start')
    expect(target({ url: 'https://ich:geheim@example.org/' })).toBe('https://•••@example.org/')
  })

  it('erkennt ein Geheimnis auch, wenn unsichtbare Zeichen es teilen', () => {
    expect(target({ command: `echo sk-aB3\u200baB3aB3aB3aB3` })).toBe('echo •••')
  })

  it('kürzt auf 200 Zeichen, nie mitten in einem Zeichenpaar', () => {
    expect(target({ command: 'a'.repeat(200) })).toBe('a'.repeat(200))
    expect(target({ command: 'a'.repeat(201) })).toBe('a'.repeat(199) + '…')
    expect(target({ command: 'a'.repeat(198) + '😀😀' })).toBe('a'.repeat(198) + '…')
  })
})
