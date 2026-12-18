import type { Token } from 'markdown-it'
import { lineCount } from './line-count'

/** Eine Beschriftung aus dem Dokument ist nur Text, nie ein Pfad zum Öffnen. */
export function codeBlock(token: Token, id: number, code: string, escape: (text: string) => string) {
  const info = token.info.trim()
  const language = info.split(/\s+/)[0] ?? ''
  const name = /(?:^|\s)(?:file(?:name)?|title)=(?:"([^"]+)"|'([^']+)'|([^\s]+))/i.exec(info)
  const file = name?.[1] ?? name?.[2] ?? name?.[3] ?? ''
  const lines = lineCount(token.content)
  const newline = token.content.endsWith('\n') ? ' data-newline' : ''
  return (
    '<div class="markdown-code" data-source-block="' +
    id +
    '" data-language="' +
    escape(language) +
    '" data-filename="' +
    escape(file) +
    '" data-count="' +
    lines +
    '"' +
    newline +
    '><div class="code-controls"></div>' +
    code +
    '<div class="code-summary"></div></div>\n'
  )
}

/** Shiki lässt nur den abschließenden Zeilenumbruch weg. Nummern bleiben CSS. */
export function codeText(block: HTMLElement): string {
  const code = block.querySelector('pre code')
  const omitted = block.hasAttribute('data-newline') && code?.parentElement?.classList.contains('shiki')
  return (code?.textContent ?? '') + (omitted ? '\n' : '')
}

/** Die Suche und beforematch zeigen den gesamten Treffer vor dem Sprung. */
export function revealCodeMatch(node: Element): void {
  node.closest('.markdown-code[data-short]')?.dispatchEvent(new Event('expand-code'))
}
