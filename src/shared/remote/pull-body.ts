/**
 * Die Beschreibung des Draft-PRs einer Idee (remote-control/22). Minimap schreibt nur zwischen seinen beiden Marken; was
 * jemand davor oder danach ergänzt, bleibt stehen.
 */
import type { RemoteDraft } from './draft'

const START = '<!-- minimap:entwurf -->'
const END = '<!-- /minimap:entwurf -->'

interface Headings {
  outcome: string
  decisions: string
  open: string
}

/** Kein Kommentar, der eine Marke nachahmt, und keine Erwähnung, die jemanden benachrichtigt; Code bleibt, wie er ist. */
function harmless(text: string): string {
  return text
    .replaceAll('<!--', '&lt;!--')
    .replace(/(`[^`\n]*`)|@(?=[a-z0-9])/gi, (_match, code?: string) => code ?? '@\u200b')
}

/** `tickets`: die Pfade im Repository. An der Überschrift „Tickets“ erkennt Minimap überall den Fortschritt. */
export function draftSection(draft: RemoteDraft, tickets: readonly string[], headings: Headings): string {
  const { outcome, decisions, open } = draft
  const parts = [
    outcome && `## ${headings.outcome}\n\n${harmless(outcome)}`,
    decisions.length &&
      `## ${headings.decisions}\n\n${decisions
        .map(
          ({ topic, answer }, index) => `${index + 1}. ${topic ? `**${harmless(topic)}:** ` : ''}${harmless(answer)}`
        )
        .join('\n')}`,
    open.length && `## ${headings.open}\n\n${open.map((item) => `- ${harmless(item)}`).join('\n')}`,
    tickets.length && `## Tickets\n\n${tickets.map((path) => `- \`${path}\``).join('\n')}`
  ]
  return [START, ...parts.filter(Boolean), END].join('\n\n')
}

/** Die Beschreibung mit dem neuen Abschnitt; ohne die Marken gehört sie jemand anderem und bleibt (`undefined`). */
export function withSection(body: string, section: string): string | undefined {
  const text = body.replaceAll('\r\n', '\n')
  const from = text.indexOf(START)
  const to = text.indexOf(END, from)
  return from < 0 || to < 0 ? undefined : text.slice(0, from) + section + text.slice(to + END.length)
}
