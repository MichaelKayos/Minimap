// Verweise der Code-Dokumentation: macht aus `symbol`, `src/….ts`, `docs/….md` und „ADR 0024“ im Kommentar einen Link,
// ohne dass jemand `{@link}` schreiben muss. Verlinkt wird nur, was eindeutig ist; alles andere bleibt Text.
import { existsSync } from 'node:fs'
import { basename, dirname, join, relative } from 'node:path/posix'
import { ReflectionKind } from 'typedoc'
import { splitDocumentReferences } from '../lib/doc-comments.mjs'

const LINKABLE =
  ReflectionKind.Function |
  ReflectionKind.Class |
  ReflectionKind.Interface |
  ReflectionKind.TypeAlias |
  ReflectionKind.Variable |
  ReflectionKind.Enum

/** Ein Name aus mehreren Wörtern. Ein einzelnes Wort wie `open` meint im Text oft einen Wert, kein Symbol. */
const COMPOUND = /^(?:[a-z]+[A-Z]|[A-Z][a-z0-9]+[A-Z]|[A-Z0-9]+_)\w*$/

const push = (map, key, value) => map.set(key, [...(map.get(key) ?? []), value])
const only = (list) => (list?.length === 1 ? list[0] : undefined)

/** Die Nachschlagewerke über alle Module und Dokumente des Projekts. `files`: Reflection → Pfad ab Repository. */
export function linkIndex(project, files) {
  const symbols = new Map()
  const paths = new Map()
  const names = new Map()
  const adrs = new Map()
  for (const [reflection, file] of files) {
    paths.set(file, reflection)
    push(names, basename(file), reflection)
    const adr = /^docs\/adr\/(\d{4})-/.exec(file)?.[1]
    if (adr) push(adrs, adr, reflection)
    for (const child of reflection.children ?? []) if (child.kindOf(LINKABLE)) push(symbols, child.name, child)
  }
  return { symbols, paths, names, adrs }
}

const moduleOf = (reflection) => {
  let current = reflection
  while (current.parent && !current.kindOf(ReflectionKind.Module)) current = current.parent
  return current
}

function codeTarget(index, code, owner) {
  const name = code.replace(/\(\)$/, '')
  if (/\.(ts|vue|md)$/.test(name)) return index.paths.get(name) ?? only(index.names.get(basename(name)))
  const candidates = index.symbols.get(name)
  if (!candidates) return undefined
  const home = moduleOf(owner)
  const near = candidates.find((candidate) => candidate.parent === home)
  return near ?? (COMPOUND.test(name) ? only(candidates) : undefined)
}

const link = (tag, text, target) => ({ kind: 'inline-tag', tag, text, target })

/** Steht das Ende des Textes in einem Markdown-Link (`[Text`) oder in einer Überschrift? Dort kein zweiter Link. */
const closed = (text) => text.lastIndexOf('[') > text.lastIndexOf(']') || /(?:^|\n)#{1,6} [^\n]*$/.test(text)

function linkedCode(index, part, owner) {
  if (!/^`[^`\n]+`$/.test(part.text)) return part
  const code = part.text.slice(1, -1)
  const target = codeTarget(index, code, owner)
  return target && target !== owner ? link('@linkcode', code, target) : part
}

/** Fließtext mit Links auf Dokumente. `before` ist der Text davor: In einem Pfad oder Link entsteht kein zweiter. */
function linkedText(index, text, owner, before) {
  let read = before
  return splitDocumentReferences(text).map((piece) => {
    const inside = closed(read) || /[/(]$/.test(read)
    const target = piece.adr ? only(index.adrs.get(piece.adr)) : index.paths.get(piece.document)
    read += piece.text
    return target && target !== owner && !inside
      ? link('@link', piece.text, target)
      : { kind: 'text', text: piece.text }
  })
}

/** Die Teile eines Kommentars oder Dokuments mit Links. */
export function linkParts(index, parts, owner) {
  let before = ''
  return parts.flatMap((part) => {
    const read = before
    before += part.text
    if (part.kind === 'text') return linkedText(index, part.text, owner, read)
    return part.kind === 'code' && !closed(read) ? linkedCode(index, part, owner) : part
  })
}

/**
 * Relative Links eines Dokuments, deren Ziel keine eigene Seite hat: ein Ordner des Quelltexts zeigt auf seinen Bereich,
 * alles andere im Repository auf GitHub. Ohne diesen Schritt kopierte TypeDoc jede verlinkte Datei in die Ausgabe.
 * `broken` bekommt jeden Pfad, den es nicht gibt.
 */
export function repositoryLinks({ index, project, root, blob, file, broken }, parts) {
  return parts.map((part) => {
    if (part.kind !== 'relative-link') return part
    const target = part.target === undefined ? undefined : project.files.resolve(part.target, project)
    if (target !== undefined && typeof target !== 'string') return part
    const written = decodeURI(part.text.split('#')[0])
    const path = target ? relative(root, target) : join(dirname(file), written).replace(/\/$/, '')
    const area = index.paths.get(path)
    if (area)
      return {
        kind: 'relative-link',
        text: part.text,
        target: project.files.registerAbsolute(`${root}/${path}`).target
      }
    if (!existsSync(`${root}/${path}`)) broken.push(`${file}: ${part.text}`)
    return { kind: 'text', text: `${blob}/${encodeURI(path)}` }
  })
}
