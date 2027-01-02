/** Liest benannte Deklarationen und ihre expliziten Typverweise ohne Methodenrümpfe. */
import ts from 'typescript'
import { contract } from './similarity.mjs'
import { relative } from 'node:path'

function kind(node) {
  if (ts.isInterfaceDeclaration(node)) return 'Interface'
  if (ts.isTypeAliasDeclaration(node)) return 'Typ'
  if (ts.isClassDeclaration(node)) return 'Klasse'
  if (ts.isEnumDeclaration(node)) return 'Enum'
}

function declarations(program) {
  const index = new Map()
  for (const file of program.getSourceFiles()) {
    const path = relative(process.cwd(), file.fileName).replaceAll('\\', '/')
    if (!path.startsWith('src/') || file.isDeclarationFile) continue
    for (const node of file.statements) {
      const category = kind(node)
      if (!category || !node.name) continue
      const line = file.getLineAndCharacterOfPosition(node.getStart()).line + 1
      const members = (node.members ?? node.type?.members ?? [])
        .filter((m) => m.name)
        .map(
          (m) =>
            m.name.getText() +
            (m.questionToken ? '?' : '') +
            (m.parameters ? '()' : '') +
            (m.type ? ' : ' + m.type.getText().replace(/\s+/g, ' ') : '')
        )
      index.set(node, { name: node.name.text, kind: category, path, line, members, links: [] })
    }
  }
  return index
}

function fieldLabel(field, ref) {
  const name = field.name.getText()
  const type = field.type
  if (!type) return name + ' · Typbezug'
  if (
    ts.isUnionTypeNode(type) &&
    type.types.includes(ref) &&
    type.types.every((t) => t === ref || t.kind === ts.SyntaxKind.UndefinedKeyword || t.getText() === 'null')
  )
    return name + ' 0..1'
  const optional = field.questionToken ? '0..1' : '1'
  if (type === ref) return name + ' ' + optional
  if (ts.isArrayTypeNode(type) && type.elementType === ref) return name + ' 0..*'
  if (
    ts.isTypeReferenceNode(type) &&
    ['Array', 'ReadonlyArray'].includes(type.typeName.getText()) &&
    type.typeArguments?.[0] === ref
  )
    return name + ' 0..*'
  return name + ' · Typbezug'
}

function relation(node, ref) {
  let part = ref
  while (part.parent !== node) part = part.parent
  if (ts.isHeritageClause(part) && ref.parent === part)
    return part.token === ts.SyntaxKind.ExtendsKeyword ? 'extends' : 'implements'
  if ((ts.isPropertySignature(part) || ts.isPropertyDeclaration(part)) && part.type) return fieldLabel(part, ref)
  if (ts.isTypeAliasDeclaration(node) && ts.isTypeLiteralNode(node.type)) {
    const member = node.type.members.find((m) => m.pos <= ref.pos && m.end >= ref.end)
    if (member && ts.isPropertySignature(member)) return fieldLabel(member, ref)
  }
  if (ts.isConstructorDeclaration(part)) return 'Konstruktor'
  if (part.name) return part.name.getText() + '()'
  return 'Typbezug'
}

function references(node, checker, index) {
  const links = new Map()
  function visit(child) {
    if (ts.isBlock(child) || ts.isClassExpression(child) || ts.isArrowFunction(child) || ts.isFunctionExpression(child))
      return
    if (ts.isTypeReferenceNode(child) || ts.isExpressionWithTypeArguments(child)) {
      let symbol = checker.getSymbolAtLocation(ts.isTypeReferenceNode(child) ? child.typeName : child.expression)
      if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol)
      for (const declaration of symbol?.declarations ?? []) {
        const target = index.get(declaration)
        if (!target) continue
        const label = relation(node, child)
        links.set(target.id + ' ' + label, { to: target.id, label })
      }
    }
    ts.forEachChild(child, visit)
  }
  ts.forEachChild(node, visit)
  return [...links.values()]
}

function project() {
  const config = ts.readConfigFile(
    ts.sys.fileExists('tsconfig.base.json') ? 'tsconfig.base.json' : 'tsconfig.node.json',
    ts.sys.readFile
  )
  const parsed = ts.parseJsonConfigFileContent(
    { ...config.config, include: ['src/**/*.ts', 'src/**/*.tsx'] },
    ts.sys,
    process.cwd()
  )
  return ts.createProgram(parsed.fileNames, parsed.options)
}

/** @param {ReturnType<typeof contract>[]} [contracts] */
export function graph(contracts, program = project()) {
  const checker = program.getTypeChecker()
  const index = declarations(program)
  const types = [...index.values()].sort(
    (a, b) => a.name.localeCompare(b.name, 'en') || a.path.localeCompare(b.path, 'en')
  )
  types.forEach((type, id) => {
    type.id = id
  })
  for (const [node, type] of index) {
    type.links = references(node, checker, index)
    if (contracts) contracts[type.id] = contract(node, checker)
  }
  return types
}
