/**
 * Markdown schon beim Streamen (native-agent-sessions/55): Die laufende Antwort zerfällt in fertige Blöcke, die als
 * HTML erscheinen, und den offenen Rest, der Klartext bleibt. Die Kanten liest markdown-it (`messageBlocks`), nicht
 * ein eigener Parser. Ein fertiger Block wird nur einmal gerendert; jedes Fragment liest nur den Text dahinter. Nur
 * eine neue Linkdefinition setzt die fertigen Blöcke neu, damit ein Referenzlink davor nicht erst am Ende umspringt.
 */
import { messageBlocks, messageReferences, type LinkReferences, type MessageBlock } from '../preview/markdown-message'

/** Setzt einen Block mit den Linkdefinitionen der ganzen Antwort; `undefined`, wenn er nicht gesetzt werden kann. */
type RenderBlock = (source: string, references?: LinkReferences) => string | undefined

/** Der Stand einer laufenden Antwort. */
export interface StreamingAnswer {
  readonly language: string
  /** Der Anfang der Antwort (Zeilenenden wie markdown-it), dessen Blöcke fertig sind. */
  readonly done: string
  /** Das HTML der fertigen Blöcke, ein Eintrag je Schritt; aneinandergehängt wie das HTML der ganzen Antwort. */
  readonly blocks: readonly string[]
  /** Der Quelltext je Eintrag in `blocks`, zum erneuten Setzen bei einer neuen Linkdefinition. */
  readonly sources: readonly string[]
  /** Die Linkdefinitionen der Antwort bis zur letzten ganzen Zeile. */
  readonly references: LinkReferences
  /** Der offene Rest als Klartext, ohne führende Leerzeilen. */
  readonly rest: string
}

/** Was als nächster Block fertig ist, beginnt in einer ganzen Zeile. Ein Absatz ohne Leerzeile danach kann noch eine
 * Überschrift werden, eine Liste oder eingerückter Code noch weiterlaufen: Sie sind erst mit dem nächsten Block fertig. */
function finishedAtEnd(block: MessageBlock, lines: readonly string[]): boolean {
  const whole = lines.length - 1
  if (block.type === 'heading' || block.type === 'hr') return true
  if (block.type === 'fence')
    return block.end - 1 > block.start && closesFence(lines[block.end - 1] ?? '', block.markup)
  if (block.type === 'paragraph' || block.type === 'table') return block.end < whole && !lines[block.end]?.trim()
  return false
}

function closesFence(line: string, markup: string): boolean {
  const fence = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line)?.[1]
  return !!fence && fence[0] === markup[0] && fence.length >= markup.length
}

/** Die Enden der fertigen Blöcke als Zeichenstellen in `complete` (nur ganze Zeilen). Ein Block reicht bis zum
 * Anfang des nächsten, damit Leerzeilen und Linkdefinitionen dazwischen weder fehlen noch doppelt erscheinen. */
function finishedCuts(complete: string): number[] {
  const blocks = messageBlocks(complete)
  const lines = complete.split('\n')
  const offsets: number[] = []
  let offset = 0
  for (const line of lines) {
    offsets.push(offset)
    offset += line.length + 1
  }
  const cuts = blocks.slice(1).map((block) => offsets[block.start]!)
  const last = blocks.at(-1)
  if (last && finishedAtEnd(last, lines)) cuts.push(offsets[last.end] ?? complete.length)
  return cuts
}

/**
 * Der nächste Stand nach einem neuen Fragment (`text` ist die ganze bisherige Antwort). Beginnt der Text nicht mehr
 * mit dem Fertigen oder wechselt die Sprache, fängt die Zerlegung neu an. Kann `render` einen Block nicht setzen,
 * bleibt er mit allem danach Klartext. Bringen die neuen Blöcke eine Linkdefinition, werden die fertigen neu gesetzt.
 */
export function advanceAnswer(
  previous: StreamingAnswer | undefined,
  text: string,
  language: string,
  render: RenderBlock
): StreamingAnswer {
  const source = text.replace(/\r\n?/g, '\n')
  const kept = previous?.language === language && source.startsWith(previous.done) ? previous : undefined
  const done = kept?.done ?? ''
  const open = source.slice(done.length)
  const complete = open.slice(0, open.lastIndexOf('\n') + 1)
  const cuts = complete ? finishedCuts(complete) : []
  const references = referencesOf(kept?.references ?? {}, complete)
  const sources = [...(kept?.sources ?? [])]
  const blocks = rerendered(kept, references, render)
  let from = 0
  for (const cut of cuts) {
    const chunk = complete.slice(from, cut)
    const html = render(chunk, references)
    if (html === undefined) break
    blocks.push(html)
    sources.push(chunk)
    from = cut
  }
  const finished = done + complete.slice(0, from)
  const rest = source.slice(finished.length).replace(/^(?:[ \t]*\n)+/, '')
  return { language, done: finished, blocks, sources, references, rest }
}

/**
 * Die Linkdefinitionen bis zur letzten ganzen Zeile, auch im offenen Rest: Steht die Definition am Ende der Antwort,
 * ist der Link schon beim Streamen gesetzt. `complete` beginnt an einer Blockgrenze; bei gleichem Namen gilt wie in
 * markdown-it die erste Definition.
 */
function referencesOf(known: LinkReferences, complete: string): LinkReferences {
  return complete.includes(']:') ? { ...messageReferences(complete), ...known } : known
}

/** Die fertigen Blöcke, neu gesetzt nur bei einer neuen Linkdefinition; ein Block, der dann scheitert, bleibt wie er war. */
function rerendered(kept: StreamingAnswer | undefined, references: LinkReferences, render: RenderBlock): string[] {
  const blocks = [...(kept?.blocks ?? [])]
  if (!kept || Object.keys(references).length === Object.keys(kept.references).length) return blocks
  return blocks.map((html, index) => render(kept.sources[index] ?? '', references) ?? html)
}

/** Eine Antwort, wie der Verlauf sie zeigt; `stream` nur, solange der Lauf sie schreibt. */
export interface ShownAnswer {
  readonly text: string
  readonly language: string
  readonly html: string | undefined
  readonly stream?: StreamingAnswer
}

/**
 * Die Darstellung einer Antwort nach neuem Text: beim Streamen der nächste Stand der Zerlegung, danach die ganze
 * Antwort auf einmal. Eine fertige Antwort mit gleichem Text und gleicher Sprache bleibt, wie sie war.
 */
export function shownAnswer(
  cached: ShownAnswer | undefined,
  next: { text: string; language: string; streaming: boolean },
  render: RenderBlock
): ShownAnswer {
  const { text, language } = next
  if (next.streaming) {
    const stream = advanceAnswer(cached?.stream, text, language, render)
    return { text, language, stream, html: stream.blocks.join('').trimEnd() || undefined }
  }
  if (cached?.text === text && cached.language === language && !cached.stream) return cached
  return { text, language, html: render(text)?.trimEnd() }
}

/** Was eine Nachricht davon braucht: das gesetzte HTML und beim Streamen den offenen Rest. */
export function answerView(answer: ShownAnswer | undefined): { html: string | undefined; rest: string | undefined } {
  return { html: answer?.html, rest: answer?.stream?.rest }
}
