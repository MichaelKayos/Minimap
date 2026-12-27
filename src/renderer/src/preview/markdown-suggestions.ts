import type { Completion, CompletionSource } from '@codemirror/autocomplete'
import { syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import type { OutputOf } from '../../../shared/contract/define'
import type { search } from '../../../shared/contract/search'
import { previewClassOf } from '../../../shared/explorer'
import { relativePath } from '../../../shared/workflow/paths'
import { documentLink, headingIds, markdownAddress } from './document-link'
import { wikiTarget } from './wiki-links'
import { inCode } from './markdown-slash'

export type SuggestionIndex = OutputOf<typeof search.markdownSuggestions>
type Kind = 'wiki' | 'image' | 'link'
interface Target {
  kind: Kind
  address: string
}

function targetOf(before: string): Target | undefined {
  const wiki = /\[\[([^[\]|\n]*)$/.exec(before)
  if (wiki) return { kind: 'wiki', address: wiki[1]! }
  const link = /(!?)\[[^\]\n]*\]\(([^()\n]*)$/.exec(before)
  if (link) return { kind: link[1] ? 'image' : 'link', address: link[2]! }
  return undefined
}

function fromSource(source: string, path: string) {
  const base = source.split('/').slice(0, -1)
  const target = path.split('/')
  let shared = 0
  while (shared < base.length && target[shared] === base[shared]) shared++
  return '../'.repeat(base.length - shared) + target.slice(shared).join('/')
}

function wikiAddress(name: string) {
  return name.startsWith('../') ? name : './' + name
}

function pathOptions(index: SuggestionIndex, source: string, kind: Kind): Completion[] {
  const paths = kind === 'wiki' ? [] : [...index.files]
  if (kind !== 'image') paths.push(...index.documents.map((doc) => doc.path))
  const options: Completion[] = []
  for (const path of paths) {
    if (path === source || relativePath(path) !== path) continue
    if (kind === 'image' && previewClassOf(path).kind !== 'image') continue
    const name = fromSource(source, path)
    if (kind === 'wiki') {
      if (/[#|[\]]/.test(name)) continue
      options.push({ label: name, apply: wikiAddress(name) })
    } else {
      options.push({ label: name, apply: markdownAddress(name) })
    }
  }
  return options
}

function headingOptions(titles: string[]): Completion[] {
  const next = headingIds()
  return titles.flatMap((title) => {
    const id = next(title)
    return id ? [{ label: id, detail: title, apply: id }] : []
  })
}

/** Die Überschriften des noch ungespeicherten Entwurfs liefert der vorhandene Editorbaum. */
function localTitles(state: EditorState) {
  const titles: string[] = []
  syntaxTree(state).iterate({
    enter(node) {
      if (!/^(?:ATX|Setext)Heading[1-6]$/.test(node.name)) return
      const first = state.doc.lineAt(node.from)
      const title = first.text
        .replace(/^\s*#+\s*/, '')
        .replace(/\s+#+\s*$/, '')
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/[*~\x60]/g, '')
        .trim()
      titles.push(title)
      return false
    }
  })
  return titles
}

function externalHeadings(index: SuggestionIndex, source: string, kind: Kind, name: string, from: number) {
  const path =
    kind === 'wiki'
      ? wikiTarget(
          name,
          source,
          index.documents.map((doc) => doc.path)
        ).matches
      : [documentLink(source, name)?.path]
  if (path.length > 1) {
    const paths = new Set(path)
    const options = index.documents
      .filter((doc) => paths.has(doc.path))
      .flatMap((doc) => {
        const base = wikiAddress(fromSource(source, doc.path))
        return headingOptions(doc.headings).map((option) => ({
          label: base + '#' + option.label,
          apply: base + '#' + option.label
        }))
      })
    return { from, options }
  }
  const found = index.documents.find((doc) => doc.path === path[0])
  return { from: from + name.length + 1, options: found ? headingOptions(found.headings) : [], validFor: /^[^)\]|]*$/ }
}

async function languages() {
  const { bundledLanguagesInfo } = await import('shiki/langs')
  return [...bundledLanguagesInfo.map(({ id, name }) => ({ label: id, detail: name })), { label: 'mermaid' }]
}

interface Source {
  path: () => string | undefined
  read: () => Promise<SuggestionIndex | undefined>
  blocked: (value: boolean) => void
}

export function linkCompletions(source: Source): CompletionSource {
  return async (context) => {
    source.blocked(false)
    const { state, pos } = context
    const line = state.doc.lineAt(pos)
    const before = state.sliceDoc(Math.max(line.from, pos - 1000), pos)
    const fence = /^ {0,3}(?:\x60{3,}|~{3,})([\w+-]*)$/.exec(before)
    if (
      fence &&
      syntaxTree(state).resolve(pos, -1).parent?.from === line.from + before.length - before.trimStart().length
    ) {
      return { from: pos - fence[1]!.length, options: await languages(), validFor: /^[\w+-]*$/ }
    }
    const target = targetOf(before)
    if (!target || inCode(state, pos)) return null
    const { address } = target
    if (address.startsWith('#'))
      return { from: pos - address.length + 1, options: headingOptions(localTitles(state)), validFor: /^[^)\]|]*$/ }
    return projectTargets(source, target, pos, () => context.aborted)
  }
}

async function projectTargets(source: Source, { address, kind }: Target, pos: number, aborted: () => boolean) {
  const path = source.path()
  if (!path || relativePath(path) !== path || /^https?:\/\//i.test(address)) return null
  if (!documentLink(path, address)) {
    source.blocked(true)
    return null
  }
  const index = await source.read()
  if (!index || aborted()) return null
  const hash = address.indexOf('#')
  const from = pos - address.length
  if (hash >= 0) return externalHeadings(index, path, kind, address.slice(0, hash), from)
  return {
    from,
    options: pathOptions(index, path, kind),
    validFor: (text: string) => /^[^#)\]|]*$/.test(text) && !!documentLink(path, text)
  }
}
