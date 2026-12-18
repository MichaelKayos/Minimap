import type { Token } from 'markdown-it'

/** KaTeX kommt nur bei echten Formel-Tokens in den Arbeits-Thread. Die Inbox nutzt den kleinen Parser. */
export async function typesetter(tokens: Token[]) {
  if (
    !tokens.some(
      (token) => token.type === 'math_block' || token.children?.some((child) => child.type === 'math_inline')
    )
  )
    return undefined
  const katex = await import('katex').catch(() => undefined)
  if (!katex) return undefined
  let remaining = 4_000_000
  return (source: string, displayMode: boolean) => {
    if (source.length > 8192 || remaining <= 0) return undefined
    try {
      let refused = false
      const html = katex.renderToString(source, {
        displayMode,
        output: 'htmlAndMathml',
        strict: 'error',
        throwOnError: true,
        maxSize: 20,
        maxExpand: 500,
        trust: () => {
          refused = true
          return false
        }
      })
      remaining -= html.length
      return refused || remaining < 0 ? undefined : html
    } catch {
      return undefined
    }
  }
}
