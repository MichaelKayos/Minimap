/**
 * Prompt-Tokens wie bei Ollama: Ein Gespräch, das weitergeht, sendet nie weniger, als die vorige Runde gesendet hat
 * (Prompt und Antwort), und nie weniger als ein Token je 4 gesendete Zeichen; so wächst die Füllung des Fensters wie
 * bei einem echten Server. Die Schleife gilt ab 85 % von `num_ctx` als voll (G33): Lange Nachrichten in einem kleinen
 * Fenster enden darum beim Ersatz eher als bei echtem Ollama. Eine im Skript genannte Zahl bleibt, wie sie ist: So
 * lässt sich ein voller Kontext gezielt spielen.
 */

interface Round {
  /** Die Nachrichten ohne Systemprompt, je als JSON; der Systemprompt darf sich zwischen Läufen ändern. */
  messages: string[]
  sent: number
}

/** Ohne Angabe im Skript: so viele Prompt-Tokens wie bisher die Vorgabe von `chatLines`. */
const DEFAULT_PROMPT = 100
/** Zeichen je Token für die Untergrenze: dichter als echte Tokenizer, die Zahl fällt eher zu hoch aus. */
const CHARS_PER_TOKEN = 4
const memories = new WeakMap<object, Round[]>()

function messagesOf(request: Record<string, unknown>): string[] {
  const messages = request['messages']
  if (!Array.isArray(messages)) return []
  return messages
    .filter((item: unknown) => !(typeof item === 'object' && item !== null && 'role' in item && item.role === 'system'))
    .map((item: unknown) => JSON.stringify(item))
}

/** Die Zeichen aller gesendeten Inhalte, mit dem Systemprompt. */
function charsOf(request: Record<string, unknown>): number {
  const messages = request['messages']
  if (!Array.isArray(messages)) return 0
  return messages.reduce((sum: number, item: unknown) => {
    const content = typeof item === 'object' && item !== null && 'content' in item ? item.content : undefined
    return sum + (typeof content === 'string' ? content.length : 0)
  }, 0)
}

/** Was die längste frühere Runde gesendet hat, deren Nachrichten diese Anfrage fortsetzt. */
function before(rounds: readonly Round[], messages: readonly string[]): number {
  let sent = 0
  let longest = -1
  for (const round of rounds) {
    const continues = round.messages.length < messages.length && round.messages.every((item, i) => item === messages[i])
    if (continues && round.messages.length > longest) {
      longest = round.messages.length
      sent = round.sent
    }
  }
  return sent
}

/**
 * Setzt `prompt_eval_count` der letzten Zeile (`done`): fehlt die Zahl, die Vorgabe; `grow` (Aufzeichnungen) hebt
 * auch eine vorhandene an. `owner` hält das Gedächtnis, je Fake-Server eines.
 */
export function growingPrompt(owner: object, request: Record<string, unknown>, body: string, grow: boolean): string {
  const rounds = memories.get(owner) ?? []
  memories.set(owner, rounds)
  const messages = messagesOf(request)
  const floor = Math.max(before(rounds, messages), Math.ceil(charsOf(request) / CHARS_PER_TOKEN))
  return body
    .split('\n')
    .map((text) => {
      if (!text.trim()) return text
      const line = JSON.parse(text) as Record<string, unknown>
      if (line['done'] !== true) return text
      const given = typeof line['prompt_eval_count'] === 'number' ? line['prompt_eval_count'] : undefined
      const prompt = given === undefined ? Math.max(DEFAULT_PROMPT, floor) : grow ? Math.max(given, floor) : given
      const output = typeof line['eval_count'] === 'number' ? line['eval_count'] : 0
      rounds.push({ messages, sent: prompt + output })
      return prompt === given ? text : JSON.stringify({ ...line, prompt_eval_count: prompt })
    })
    .join('\n')
}
