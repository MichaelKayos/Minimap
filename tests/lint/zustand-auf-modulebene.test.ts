// Der Hauptprozess bekommt seine Teile vom Zusammenbau (`app/compose.ts`), nicht
// über Setter auf Modulebene (technik/124). Zwei Prüfungen: Kein Modul in
// src/main exportiert `provide…` oder `init…`, und die Zahl der Deklarationen
// von `let`, `Map` und `Set` auf Modulebene (ohne Adapter) darf nur fallen.
import { readdirSync, readFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

/**
 * Vor technik/124 waren es 71 in 35 Dateien, danach 30 in 16, nach technik/129 29, vor technik/147 27, danach 26, nach technik/156 24,
 * nach sessions/48 12 (der Zugang zu den Sessions lebt im Objekt aus `createTerminals`), nach technik/169 11 (das Bild des
 * Punkts am Fenster liegt im Electron-Adapter):
 * Das Protokoll hat keine Senke auf Modulebene mehr, die Bereiche der Fenster keine Tabelle (gezählt wie hier). Fällt die Zahl, sinkt auch diese Grenze;
 * steigen darf sie nicht.
 */
const MODULE_STATE_LIMIT = 11

const MAIN = 'src/main'

/** Die Quelltexte unter `src/main`, ohne Tests, mit `/` als Trenner. */
function mainFiles(): string[] {
  return readdirSync(MAIN, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts') && !file.endsWith('.d.ts'))
    .map((file) => file.split(sep).join('/'))
}

function parse(file: string): ts.SourceFile {
  return ts.createSourceFile(file, readFileSync(join(MAIN, file), 'utf8'), ts.ScriptTarget.Latest, true)
}

const exported = (node: ts.Node): boolean =>
  ts.canHaveModifiers(node) &&
  !!ts.getModifiers(node)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)

/** Exportierte Funktionen und Konstanten, deren Name mit `provide` oder `init` beginnt. */
function setters(source: ts.SourceFile): string[] {
  const names = source.statements.flatMap((statement) => {
    if (!exported(statement)) return []
    if (ts.isFunctionDeclaration(statement) && statement.name) return [statement.name.text]
    if (ts.isVariableStatement(statement))
      return statement.declarationList.declarations.map((declaration) => declaration.name.getText(source))
    return []
  })
  return names.filter((name) => /^(provide|init)[A-Z]/.test(name))
}

const COLLECTIONS = /^(Map|Set|WeakMap|WeakSet)$/

/** `let` auf Modulebene und Konstanten, die mit `new Map`/`new Set` beginnen: je Deklaration ein Eintrag. */
function moduleState(source: ts.SourceFile): string[] {
  return source.statements.flatMap((statement) => {
    if (!ts.isVariableStatement(statement)) return []
    const isLet = (statement.declarationList.flags & ts.NodeFlags.Let) !== 0
    return statement.declarationList.declarations
      .filter((declaration) => {
        const value = declaration.initializer
        return isLet || (!!value && ts.isNewExpression(value) && COLLECTIONS.test(value.expression.getText(source)))
      })
      .map((declaration) => declaration.name.getText(source))
  })
}

describe('Zustand auf Modulebene im Hauptprozess (technik/124)', () => {
  it('kein Modul exportiert einen Setter provide… oder init…', () => {
    const found = mainFiles().flatMap((file) => setters(parse(file)).map((name) => `${file}: ${name}`))

    expect(found).toEqual([])
  })

  it(`höchstens ${MODULE_STATE_LIMIT} Deklarationen von let, Map und Set auf Modulebene, Adapter ausgenommen`, () => {
    const found = mainFiles()
      .filter((file) => !file.startsWith('adapters/'))
      .flatMap((file) => moduleState(parse(file)).map((name) => `${file}: ${name}`))

    expect(found.length, found.join('\n')).toBeLessThanOrEqual(MODULE_STATE_LIMIT)
  })

  it('zählt let, Map und Set, aber nicht const mit anderem Wert, und findet exportierte Setter', () => {
    const source = ts.createSourceFile(
      'probe.ts',
      [
        'let a = 1',
        'let b, c',
        'const d = new Map<string, number>()',
        'const e = new Set([1])',
        'const f = new WeakMap()',
        'const g = 2',
        'const h = new Date()',
        'function inner() { let i = 1; return i }',
        'export function provideThing(): void {}',
        'export const initOther = (): void => {}',
        'export function provider(): void {}',
        'function initHidden(): void {}'
      ].join('\n'),
      ts.ScriptTarget.Latest,
      true
    )

    expect(moduleState(source)).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
    expect(setters(source)).toEqual(['provideThing', 'initOther'])
  })
})
