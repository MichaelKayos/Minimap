// Die Suche in den Doc-Kommentaren (`npm run code-doku:suche`), rein bis auf den Compiler-Parser: Dateien kommen über
// `files` herein. Gelesen wird nur die Syntax, ohne Typprüfung; eine Suche dauert Sekunden.
import ts from 'typescript'
import { commentText, fileHeader, firstSentence, vueScript } from './doc-comments.mjs'

const MAX_SIMILAR = 20

/** Code und Zeilenversatz einer Datei; bei `.vue` der Inhalt des `<script>`. */
function sourceOf(file, text) {
  if (!file.endsWith('.vue')) return { code: text, line: 1 }
  return vueScript(text) ?? { code: '', line: 1 }
}

const isExported = (node) =>
  ts.canHaveModifiers(node) && ts.getModifiers(node)?.some(({ kind }) => kind === ts.SyntaxKind.ExportKeyword)

/** Die Deklaration ohne Rumpf: bei Funktionen bis zum Rückgabetyp, bei Werten bis zum Typ oder dem Anfang des Werts. */
function signatureOf(node, source) {
  const text = (from, to) => source.text.slice(from, to).trim()
  const start = node.getStart(source)
  if (ts.isFunctionDeclaration(node) && node.body) return text(start, node.body.getStart(source))
  if (ts.isClassDeclaration(node)) return text(start, node.members.pos).replace(/\{$/, '').trim()
  if (ts.isVariableStatement(node)) {
    const value = node.declarationList.declarations[0]?.initializer
    if (value && ts.isArrowFunction(value)) return text(start, value.equalsGreaterThanToken.end)
    const type = node.declarationList.declarations[0]?.type
    if (value && type) return text(start, type.end)
  }
  const lines = text(start, node.end).split('\n')
  return lines.length > 40 ? [...lines.slice(0, 40), '…'].join('\n') : lines.join('\n')
}

const namesOf = (node) =>
  ts.isVariableStatement(node)
    ? node.declarationList.declarations.map(({ name }) => name).filter(ts.isIdentifier)
    : node.name
      ? [node.name]
      : []

/** Die Exporte einer Datei mit Signatur, Kommentar und Zeile. */
export function exportsOf(file, text) {
  const { code, line } = sourceOf(file, text)
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  return source.statements.filter(isExported).flatMap((node) => {
    const comment = (ts.getLeadingCommentRanges(code, node.pos) ?? [])
      .map(({ pos, end }) => code.slice(pos, end))
      .findLast((one) => one.startsWith('/**'))
    return namesOf(node).map((name) => ({
      name: name.text,
      file,
      line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + line,
      signature: signatureOf(node, source),
      doc: comment ? commentText(comment) : ''
    }))
  })
}

function moduleDoc(file, text) {
  const header = fileHeader(sourceOf(file, text).code)
  return header ? commentText(header) : ''
}

function folderResult(files, folder) {
  const modules = files
    .all()
    .filter((file) => file.startsWith(`${folder}/`))
    .sort()
    .map((file) => {
      const text = files.read(file)
      const doc = moduleDoc(file, text)
      const [only, ...others] = doc ? [] : exportsOf(file, text)
      return { file, purpose: firstSentence(doc || (others.length === 0 ? (only?.doc ?? '') : '')) }
    })
  return { kind: 'folder', term: folder, modules }
}

function symbolResult(files, term) {
  const lower = term.toLowerCase()
  const found = files
    .containing(term)
    .flatMap((file) => exportsOf(file, files.read(file)))
    .filter(({ name }) => name.toLowerCase().includes(lower))
  const component = files.all().filter((file) => file.endsWith(`/${term}.vue`))
  const exact = found.filter(({ name }) => name === term)
  if (component.length > 0 && exact.length === 0) return fileResult(files, component[0])
  if (exact.length > 0) return { kind: 'symbol', term, symbols: exact }
  if (found.length > 0) return { kind: 'similar', term, symbols: found.slice(0, MAX_SIMILAR), total: found.length }
  return { kind: 'none', term }
}

function fileResult(files, file) {
  const text = files.read(file)
  return { kind: 'file', term: file, doc: moduleDoc(file, text), symbols: exportsOf(file, text) }
}

/** Sucht `term`: ein Pfad ab der Wurzel (Ordner oder Datei), sonst der Name eines Exports oder einer Komponente. */
export function searchDocs(files, term) {
  const kind = files.kind(term)
  if (kind === 'folder') return folderResult(files, term)
  if (kind === 'file') return fileResult(files, term)
  return symbolResult(files, term)
}

const place = ({ file, line }) => `${file}:${line}`
const row = (left, right) => (right ? `- ${left} — ${right}` : `- ${left}`)

/** Das Ergebnis als Markdown. */
export function formatResult(result) {
  switch (result.kind) {
    case 'folder':
      return [`# ${result.term}`, '', ...result.modules.map(({ file, purpose }) => row(file, purpose))].join('\n')
    case 'file':
      return [
        `# ${result.term}`,
        ...(result.doc ? ['', result.doc] : []),
        '',
        ...result.symbols.map((symbol) => row(`\`${symbol.name}\` (${symbol.line})`, firstSentence(symbol.doc)))
      ].join('\n')
    case 'symbol':
      return result.symbols
        .map(({ name, file, line, doc, signature }) =>
          [`# ${name}`, place({ file, line }), '', '```ts', signature, '```', ...(doc ? ['', doc] : [])].join('\n')
        )
        .join('\n\n')
    case 'similar':
      return [
        `Kein Export heißt „${result.term}“. Ähnlich (${result.symbols.length} von ${result.total}):`,
        ...result.symbols.map((symbol) => row(`\`${symbol.name}\` ${place(symbol)}`, firstSentence(symbol.doc)))
      ].join('\n')
    default:
      return `Nichts gefunden zu „${result.term}“.`
  }
}
