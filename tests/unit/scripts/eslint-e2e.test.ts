// Die Hilfen der Regeln „namedSelectors“ und „fixmeWithTicket“; die Regeln selbst prüfen die Lint-Tests unter tests/lint/.
import { Linter } from 'eslint'
import { describe, expect, it } from 'vitest'
import {
  e2ePlugin,
  isFixme,
  isProcessPlatform,
  keyName,
  methodSelectorArgument,
  revealsPlatform,
  selectorArgument,
  ticketPattern
} from '../../../scripts/lib/eslint-e2e.mjs'

const literal = { type: 'Literal', value: '.klasse' }

function call(callee: object, args: object[]) {
  // Ein Aufrufknoten in der Form, die ESLint liefert; nur die gelesenen Felder.
  return { callee, arguments: args } as Parameters<typeof selectorArgument>[0]
}

describe('selectorArgument', () => {
  it('liefert das erste Argument eines Aufrufs von find', () => {
    expect(selectorArgument(call({ type: 'Identifier', name: 'find' }, [literal]))).toBe(literal)
  })

  it('liefert das erste Argument eines Aufrufs von findAll', () => {
    expect(selectorArgument(call({ type: 'Identifier', name: 'findAll' }, [literal]))).toBe(literal)
  })

  it('ignoriert Aufrufe anderer Funktionen', () => {
    expect(selectorArgument(call({ type: 'Identifier', name: 'byRole' }, [literal]))).toBeUndefined()
  })

  it('ignoriert Methodenaufrufe, deren Aufrufer kein Name ist', () => {
    const member = { type: 'MemberExpression' }
    expect(selectorArgument(call(member, [literal]))).toBeUndefined()
  })

  it('liefert nichts ohne Argument', () => {
    expect(selectorArgument(call({ type: 'Identifier', name: 'find' }, []))).toBeUndefined()
  })

  it('liefert nichts, wenn das erste Argument ein Spread ist', () => {
    const spread = { type: 'SpreadElement' }
    expect(selectorArgument(call({ type: 'Identifier', name: 'find' }, [spread]))).toBeUndefined()
  })
})

const name = (text: string) => ({ type: 'Identifier', name: text })
const member = (object: object, property: object, computed = false) => ({
  type: 'MemberExpression',
  object,
  property,
  computed
})

describe('methodSelectorArgument', () => {
  it.each(['querySelector', 'querySelectorAll', 'locator', 'closest'])(
    'liefert das erste Argument von %s',
    (method) => {
      expect(methodSelectorArgument(call(member(name('document'), name(method)), [literal]))).toBe(literal)
    }
  )

  it('ignoriert andere Methoden', () => {
    expect(methodSelectorArgument(call(member(name('page'), name('click')), [literal]))).toBeUndefined()
  })

  it('ignoriert Aufrufe ohne Methode', () => {
    expect(methodSelectorArgument(call(name('querySelector'), [literal]))).toBeUndefined()
  })

  it('ignoriert berechnete Methodennamen', () => {
    const computed = member(name('document'), name('querySelector'), true)
    expect(methodSelectorArgument(call(computed, [literal]))).toBeUndefined()
  })

  it('ignoriert Methodennamen, die kein Name sind', () => {
    const privateName = member(name('document'), { type: 'PrivateIdentifier', name: 'closest' })
    expect(methodSelectorArgument(call(privateName, [literal]))).toBeUndefined()
  })

  it('liefert nichts ohne Argument oder mit Spread', () => {
    const callee = member(name('document'), name('closest'))
    expect(methodSelectorArgument(call(callee, []))).toBeUndefined()
    expect(methodSelectorArgument(call(callee, [{ type: 'SpreadElement' }]))).toBeUndefined()
  })
})

type Callee = Parameters<typeof isFixme>[0]
const callee = (node: object) => node as Callee

describe('isFixme', () => {
  it('erkennt test.fixme und test.describe.fixme', () => {
    expect(isFixme(callee(member(name('test'), name('fixme'))))).toBe(true)
    expect(isFixme(callee(member(member(name('test'), name('describe')), name('fixme'))))).toBe(true)
  })

  it.each([
    ['einen bloßen Namen', name('fixme')],
    ['test.skip', member(name('test'), name('skip'))],
    ['fixme an einem anderen Objekt', member(name('it'), name('fixme'))],
    ['test.step.fixme', member(member(name('test'), name('step')), name('fixme'))],
    ['einen berechneten Namen', member(name('test'), name('fixme'), true)],
    ['fixme an einem Aufruf', member({ type: 'CallExpression' }, name('fixme'))]
  ])('erkennt nicht %s', (_name, node) => {
    expect(isFixme(callee(node))).toBe(false)
  })
})

describe('ticketPattern', () => {
  const pattern = ticketPattern(['testing', 'app-rahmen'])

  it.each(['testing/41', '(testing/41)', 'siehe testing/41.', 'app-rahmen/27: Fokus', 'testing/15, testing/23'])(
    'findet eine Nummer in „%s“',
    (text) => {
      expect(pattern.test(text)).toBe(true)
    }
  )

  it.each(['support/2', 'jobs/05-agenten', 'x/testing/2', 'testing/205-geruest', 'testing/41.md', 'terminal/62'])(
    'findet keine Nummer in „%s“',
    (text) => {
      expect(pattern.test(text)).toBe(false)
    }
  )
})

// Beide Regeln im Linter im Speicher, ohne Dateien und Konfiguration; die vollständigen Fälle stehen unter tests/lint/.
function ruleIds(code: string): string[] {
  const config = {
    languageOptions: { ecmaVersion: 'latest' as const, sourceType: 'module' as const },
    plugins: { e2e: e2ePlugin },
    rules: { 'e2e/named-selectors': 'error' as const, 'e2e/fixme-with-ticket': 'error' as const }
  }
  return new Linter({ configType: 'flat' }).verify(code, config).map((message) => message.ruleId ?? '')
}

describe('die Regeln im Linter', () => {
  it('meldet eine Klasse ohne Kommentar und lässt sie mit Kommentar zu', () => {
    expect(ruleIds("document.querySelector('.host')")).toEqual(['e2e/named-selectors'])
    expect(ruleIds("// ohne Namen: xterm hat keinen Namen.\ndocument.querySelector('.host')")).toEqual([])
    expect(ruleIds('find(`//li[${1}]`)')).toEqual(['e2e/named-selectors'])
  })

  it('lässt Text-Selektoren, Attribute und Variablen zu', () => {
    expect(ruleIds("find('button.keep=Behalten'); find('[role=\"tree\"]'); find(selector); find(1)")).toEqual([
      'e2e/named-selectors'
    ])
    expect(ruleIds("find('button=Speichern'); el.closest('[aria-label=\"Verlauf\"]'); el.closest(name)")).toEqual([])
  })

  it('meldet test.fixme ohne Ticketnummer und lässt es mit Nummer zu', () => {
    expect(ruleIds("test.fixme('Fall', () => {})")).toEqual(['e2e/fixme-with-ticket'])
    expect(ruleIds("// testing/41\ntest.describe.fixme('Gruppe', () => {})")).toEqual([])
    expect(ruleIds("/* testing/41 */\n\n// wackelt\ntest.fixme('Fall', () => {})")).toEqual(['e2e/fixme-with-ticket'])
  })
})

describe('Hilfen der Regel „noPlatformChecks“ (testing/64)', () => {
  const id = (name: string) => ({ type: 'Identifier', name })
  const text = (value: unknown) => ({ type: 'Literal', value })

  it('liest den Namen eines Schlüssels als Name oder Text', () => {
    expect(keyName(id('platform'))).toBe('platform')
    expect(keyName(text('platform'))).toBe('platform')
    expect(keyName(text(1))).toBeUndefined()
  })

  it('erkennt process.platform und process["platform"], nichts anderes', () => {
    expect(isProcessPlatform({ object: id('process'), property: id('platform') })).toBe(true)
    expect(isProcessPlatform({ object: id('process'), property: text('platform') })).toBe(true)
    expect(isProcessPlatform({ object: id('process'), property: id('cwd') })).toBe(false)
    expect(isProcessPlatform({ object: id('os'), property: id('platform') })).toBe(false)
    expect(isProcessPlatform({ object: { type: 'ThisExpression' }, property: id('platform') })).toBe(false)
  })

  it('meldet aus node:os platform und den ganzen Modul, nicht tmpdir', () => {
    expect(revealsPlatform({ type: 'ImportSpecifier', imported: id('platform') })).toBe(true)
    expect(revealsPlatform({ type: 'ImportSpecifier', imported: text('platform') })).toBe(true)
    expect(revealsPlatform({ type: 'ImportNamespaceSpecifier' })).toBe(true)
    expect(revealsPlatform({ type: 'ImportDefaultSpecifier' })).toBe(true)
    expect(revealsPlatform({ type: 'ImportSpecifier', imported: id('tmpdir') })).toBe(false)
  })

  it('meldet im Linter isMac, process.platform und platform aus node:os', () => {
    const config = {
      languageOptions: { ecmaVersion: 'latest' as const, sourceType: 'module' as const },
      plugins: { e2e: e2ePlugin },
      rules: { 'e2e/no-platform-checks': 'error' as const }
    }
    // Je Regel einmal: `import { isMac }` trifft Name und Import.
    const ids = (code: string) => [
      ...new Set(new Linter({ configType: 'flat' }).verify(code, config).map((message) => message.ruleId ?? ''))
    ]
    expect(ids("import { isMac } from './shared.mjs'")).toEqual(['e2e/no-platform-checks'])
    expect(ids('export const a = process.platform')).toEqual(['e2e/no-platform-checks'])
    expect(ids("import { platform, tmpdir } from 'node:os'\nexport const b = tmpdir()")).toEqual([
      'e2e/no-platform-checks'
    ])
    expect(ids("import { tmpdir } from 'fs'\nexport const c = process.cwd() + tmpdir")).toEqual([])
  })
})
