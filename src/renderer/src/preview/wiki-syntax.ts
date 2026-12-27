import type { MarkdownIt } from 'markdown-it'

/** Eigene Inline-Regel, damit Code, maskierte Klammern und Linktexte unangetastet bleiben. */
export function addWikiSyntax(parser: MarkdownIt): void {
  parser.inline.ruler.before('link', 'wiki', (state, silent) => {
    if (state.linkLevel || !state.src.startsWith('[[', state.pos)) return false
    const match = /^\[\[([^[\]|\n]+)(?:\|([^[\]\n]+))?\]\]/.exec(state.src.slice(state.pos, state.posMax))
    const address = match?.[1]?.trim()
    if (!match || !address) return false
    if (!silent) {
      const token = state.push('wiki', 'a', 0)
      token.attrSet('data-wiki', address)
      token.attrSet('title', address)
      token.content = match[2]?.trim() || address
    }
    state.pos += match[0].length
    return true
  })
  parser.renderer.rules['wiki'] = (tokens, index, _options, _env, renderer) => {
    const token = tokens[index]!
    return '<a' + renderer.renderAttrs(token) + '>' + parser.utils.escapeHtml(token.content) + '</a>'
  }
}
