import { sources } from './quellen'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

// Sperrliste für alte Ergebnisformen (architecture/110, docs/architecture.md, „Fehler und Ergebnisse“).
// Als Muster gilt: ein exportierter `*Result`-Typ ist entweder eine Vereinigung mit `Refused<…>` oder einem Interface,
// das es erweitert (Wert oder `reason` aus einer geschlossenen Menge), oder eine Vereinigung von `{ ok: true, … }` und `{ ok: false, failure }`.
// Alles andere steht unten mit Namen. Die Liste darf nur schrumpfen: Ein neuer Abweichler lässt den Test
// scheitern, ein umgebauter muss aus der Liste. Der Test sucht unter `src/` und nennt keine Pfade.

const OLD_FORMS = [
  'CanvasSaveResult',
  'ClaudeCheckResult',
  'CreateResult',
  'FeatureEditResult',
  'FileHitResult',
  'FileSaveResult',
  // Aus worktree-management, älter als diese Liste (Merge von PR 20): `{ reason }` ohne `Refused` und `{ ok: false } & Schritt`.
  'NewWorktreeResult',
  'ParseResult',
  'PrepareResult',
  'ReadResult',
  'RenderResult',
  'ResumeSessionResult',
  'SaveConfigResult',
  'SetupResult',
  'ShellResult',
  'SunsetResult',
  'TemplateDeleteResult',
  'TemplateWriteResult',
  'TicketWriteResult',
  'WindowsCommandResult'
]

type Declaration = ts.TypeAliasDeclaration | ts.InterfaceDeclaration

function collect(): { exported: Declaration[]; byName: Map<string, Declaration> } {
  const exported: Declaration[] = []
  const byName = new Map<string, Declaration>()
  for (const { file, text } of sources) {
    if (!/\.tsx?$/.test(file) || file.endsWith('.d.ts')) continue
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
    for (const node of source.statements) {
      if (!ts.isTypeAliasDeclaration(node) && !ts.isInterfaceDeclaration(node)) continue
      byName.set(node.name.text, node)
      if (node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) && node.name.text.endsWith('Result')) {
        exported.push(node)
      }
    }
  }
  return { exported, byName }
}

/** Die Glieder einer Vereinigung, Klammern und Verweise auf Aliase aufgelöst. */
function members(node: ts.TypeNode, byName: Map<string, Declaration>, depth = 0): ts.Node[] {
  if (ts.isParenthesizedTypeNode(node)) return members(node.type, byName, depth)
  if (ts.isUnionTypeNode(node)) return node.types.flatMap((t) => members(t, byName, depth))
  if (ts.isTypeReferenceNode(node) && depth < 5) {
    const name = node.typeName.getText()
    const target = name === 'Refused' ? undefined : byName.get(name)
    if (target && ts.isTypeAliasDeclaration(target)) return members(target.type, byName, depth + 1)
    if (target) return [target]
  }
  return [node]
}

function property(node: ts.Node, name: string): ts.PropertySignature | undefined {
  if (!ts.isTypeLiteralNode(node) && !ts.isInterfaceDeclaration(node)) return undefined
  return node.members.filter(ts.isPropertySignature).find((m) => m.name.getText() === name)
}

function follows(declaration: Declaration, byName: Map<string, Declaration>): boolean {
  if (!ts.isTypeAliasDeclaration(declaration)) return false
  const parts = members(declaration.type, byName)
  // Eine Ablehnung ist `Refused<…>` selbst oder ein Interface, das es erweitert (etwa mit `ok: false` als Diskriminator).
  const isRefused = (part: ts.Node): boolean =>
    (ts.isTypeReferenceNode(part) && part.typeName.getText() === 'Refused') ||
    (ts.isInterfaceDeclaration(part) &&
      (part.heritageClauses ?? []).some((clause) =>
        clause.types.some((type) => type.expression.getText() === 'Refused')
      ))
  if (parts.some(isRefused)) return true
  return (
    parts.length > 0 &&
    parts.every((part) => {
      const ok = property(part, 'ok')?.type?.getText()
      if (ok === 'true') return true
      return ok === 'false' && property(part, 'failure')?.type?.getText() === 'Failure'
    })
  )
}

describe('Ergebnisformen', () => {
  const { exported, byName } = collect()
  const deviating = exported
    .filter((declaration) => !follows(declaration, byName))
    .map((declaration) => declaration.name.text)
    .sort()

  it('nennt die Abweichler vom Muster, die Liste schrumpft nur', () => {
    expect(deviating, 'Neuer Abweichler: dem Muster folgen. Umgebauter: aus OLD_FORMS streichen.').toEqual(OLD_FORMS)
  })
})
