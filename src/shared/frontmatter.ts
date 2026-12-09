/**
 * Der Kopf einer Markdown-Datei (Frontmatter: YAML zwischen zwei `---`), an
 * einer Stelle: Tickets und Vorlagen (`workflow/markdown`) und die Vorschau
 * (`renderer/preview/frontmatter`) trennen ihn hier ab.
 */

// Die erste Zeile ist `---`, eine spätere ebenso. Davor darf ein BOM stehen, die Zeilenenden sind LF oder CRLF.
const HEAD = /^\uFEFF?---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)/

/** Der YAML-Text zwischen den Linien und der Rest der Datei. Ohne geschlossenen Kopf: `undefined`. */
export function splitHead(source: string): { yaml: string; body: string } | undefined {
  const match = HEAD.exec(source)
  if (!match) return undefined
  return { yaml: match[1] ?? '', body: source.slice(match[0].length) }
}
