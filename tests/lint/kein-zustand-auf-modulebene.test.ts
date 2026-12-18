// Kein Zustand auf Modulebene im Hauptprozess (architecture/65, architecture/94, architecture/99): `let`, `new Map`, `new Set`, `new WindowPart` und die
// Setter `provide…`/`init…` auf Modulebene meldet ESLint (`moduleState`, `moduleSetter` in eslint.config.js),
// außer in den Adaptern. Jeder Fall prüft den Text, als stünde er in der genannten ausgedachten Datei.
import { describe, expect, it } from 'vitest'
import { findings, probe } from './proben'

const MESSAGE = /^no-restricted-syntax: Kein Zustand auf Modulebene/
const SETTER = /^no-restricted-syntax: Kein exportiertes provide/

const state = async (file: string, code: string): Promise<number> =>
  (await findings(file, `${code}\n`)).filter((finding) => MESSAGE.test(finding)).length
const setters = async (file: string, code: string): Promise<number> =>
  (await findings(file, `${code}\n`)).filter((finding) => SETTER.test(finding)).length

describe('Kein Zustand auf Modulebene im Hauptprozess', { timeout: 30_000 }, () => {
  it.each([
    'let counter = 0',
    'let a, b',
    'export let shared: string | undefined',
    'const open = new Map<string, number>()',
    'const seen = new Set<string>()',
    'const weak = new WeakMap<object, number>()',
    'const typed: Map<string, number> = new Map()',
    'const cast = new Map() as Map<string, number>',
    'export const exported = new Set([1])',
    'const parts = new WindowPart<Thing>()',
    'export const shared = new WindowPart<Thing>()'
  ])('meldet %s in den Ordnern des Hauptprozesses', async (line) => {
    for (const file of [probe.main, probe.windows, probe.workflow, probe.mainRoot, probe.app, probe.ipcRoute]) {
      expect([file, await state(file, line)]).toEqual([file, 1])
    }
  })

  it('lässt Konstanten, Zustand in Funktionen, Tests und die Adapter durch', async () => {
    const inFunction =
      'export function create() {\n  let count = 0\n  const open = new Map<string, number>()\n  const parts = new WindowPart<Thing>()\n  return { count, open, parts }\n}'
    expect(await state(probe.main, 'const LIMIT = 3\nconst NAMES = ["a", "b"] as const')).toBe(0)
    expect(await state(probe.main, 'const stamp = new Date()')).toBe(0)
    expect(await state(probe.main, inFunction)).toBe(0)
    for (const line of ['let counter = 0', 'const open = new Map<string, number>()']) {
      expect(await state(probe.mainTest, line)).toBe(0)
      expect(await state(probe.electronAdapter, line)).toBe(0)
      expect(await state(probe.filesAdapter, line)).toBe(0)
      expect(await state(probe.unitTest, line)).toBe(0)
    }
  })

  it.each([
    'export function provideThing(): void {}',
    'export const initOther = (): void => {}',
    'export const provideLater = 1'
  ])('meldet den Setter %s', async (line) => {
    expect([line, await setters(probe.main, line)]).toEqual([line, 1])
  })

  it('lässt Namen, die nur ähnlich beginnen, und nicht exportierte Funktionen durch', async () => {
    expect(await setters(probe.main, 'export function provider(): void {}')).toBe(0)
    expect(await setters(probe.main, 'function initHidden(): void {}')).toBe(0)
  })
})
