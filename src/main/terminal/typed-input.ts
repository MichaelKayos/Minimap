/**
 * Tippt der Nutzer gerade in eine Session, oder steht dort ein Entwurf, den er noch nicht gesendet hat? Wer ein
 * Terminal von sich aus trennt, fragt das vorher (agent-inbox/13). Gemerkt wird je Session nur, ob etwas steht, nie
 * was; der Entwurf lebt in der Session, darum gilt der Stand auch nach dem Trennen und Neuladen.
 *
 * Gesendet oder verworfen ist er mit Enter, Strg+C und, in einer einzelnen Zeile, Strg+U. Alles andere lässt im
 * Zweifel einen Entwurf stehen; ob die Eingabe doch leer ist, sagt dann das Bild des Terminals.
 */
import type { SessionId } from '../../shared/brands'

/** So lange nach der letzten Eingabe gilt der Nutzer als tippend. */
export const QUIET_MS = 5_000

interface Typed {
  draft: boolean
  /** Der Entwurf ist eine Zeile mit der Schreibmarke am Ende: Strg+U leert ihn ganz. */
  plain: boolean
  /** In einem eingefügten Block: Zeilenumbrüche darin senden nichts. */
  pasting: boolean
  /** Das letzte Zeichen war ein Gegenstrich: Enter danach ist ein Zeilenumbruch. */
  escaped: boolean
  /** Der Anfang einer Steuerfolge, deren Rest noch kommt. */
  rest: string
  at: number
  checking: boolean
}

const ESC = '\x1b'
/** Eine Folge mit Text (OSC, DCS), ohne ihr Ende BEL oder ST. */
const STRING_BODY = `${ESC}[\\]P_^][^\x07${ESC}]*`
/** Eine Steuerfolge oder ein einzelnes Zeichen; ESC mit Zeichen ist die Taste mit Alt. */
const TOKEN = new RegExp(
  `${ESC}\\[[0-?]*[ -/]*[@-~]|${STRING_BODY}(?:\x07|${ESC}\\\\)|${ESC}O[ -~]|${ESC}[^${ESC}]|[^]`,
  'gu'
)
/** Eine angefangene Folge am Ende; ein ESC allein ist die Taste. */
const OPEN_SEQUENCE = new RegExp(`(?:${ESC}\\[[0-?]*[ -/]*|${STRING_BODY}${ESC}?)$`)
/** Was das Terminal selbst antwortet oder die Maus meldet: Geräteangaben, Position, Fokus, Farben. */
const REPLY = new RegExp(
  `^${ESC}(?:\\[[?>=]?[\\d;]*(?:c|n|\\$y)|\\[\\??\\d+;\\d+R|\\[[IO]|\\[<[\\d;]*[Mm]|[\\]P_^].)`,
  's'
)
/** Tasten, die nur die Schreibmarke bewegen oder nichts am Entwurf ändern. */
const MOVE = new RegExp(
  `^(?:${ESC}(?:\\[[\\d;]*[CDFHZ]|\\[[56][\\d;]*~|O[CDFH]|[bf])?|[\x01\x02\x05\x06\x0c\x0f\x14\x0b\x7f\b])$`
)

/** Was ein Zeichen bedeutet, außerhalb und innerhalb eines eingefügten Blocks. */
function meaningOf(token: string, { pasting, escaped }: Typed): 'sent' | 'line-cleared' | 'moved' | 'text' {
  if (pasting) return 'text'
  if ((token === '\r' && !escaped) || token === '\x03') return 'sent'
  if (token === '\x15') return 'line-cleared'
  return MOVE.test(token) ? 'moved' : 'text'
}

function draftOf(typed: Typed, token: string): void {
  if (token === `${ESC}[200~` || token === `${ESC}[201~`) {
    typed.pasting = token === `${ESC}[200~`
    return
  }
  const meaning = meaningOf(token, typed)
  typed.escaped = token === '\\'
  if (meaning === 'sent') typed.draft = false
  // Aus mehreren Zeilen oder mitten im Text leert Strg+U nicht alles.
  if (meaning === 'line-cleared' && typed.plain) typed.draft = false
  if (meaning === 'moved' && typed.draft && token !== '\x7f') typed.plain = false
  if (meaning === 'text') {
    typed.plain = (typed.plain || !typed.draft) && !['\r', '\n', ESC].some((char) => token.includes(char))
    typed.draft = true
  }
}

export function createTypedInput() {
  const sessions = new Map<SessionId, Typed>()

  return {
    /** Der Nutzer gab `data` in die Session ein. */
    note(id: SessionId, data: string): boolean {
      const typed = sessions.get(id) ?? {
        draft: false,
        plain: true,
        pasting: false,
        escaped: false,
        rest: '',
        at: 0,
        checking: false
      }
      const text = typed.rest + data
      typed.rest = OPEN_SEQUENCE.exec(text)?.[0] ?? ''
      const tokens = text.slice(0, text.length - typed.rest.length).match(TOKEN) ?? []
      const own = tokens.filter((token) => typed.pasting || !REPLY.test(token))
      if (!own.length && !typed.rest) return false
      for (const token of own) draftOf(typed, token)
      typed.at = Date.now()
      sessions.set(id, typed)
      return own.length > 0
    },
    /**
     * Tippt der Nutzer, oder steht ein Entwurf? Nach der Ruhezeit prüft `showsEmpty` nebenher am Bild, ob die
     * Eingabe doch leer ist; das gilt ab der nächsten Frage.
     */
    isTyping(id: SessionId, showsEmpty: () => Promise<boolean>): boolean {
      const typed = sessions.get(id)
      if (!typed) return false
      if (Math.abs(Date.now() - typed.at) < QUIET_MS) return true
      if (typed.draft && !typed.checking) {
        const { at } = typed
        typed.checking = true
        void showsEmpty()
          .catch(() => false)
          .then((empty) => {
            typed.checking = false
            if (empty && typed.at === at) typed.draft = false
          })
      }
      return typed.draft
    },
    forget: (id: SessionId): void => void sessions.delete(id)
  }
}
