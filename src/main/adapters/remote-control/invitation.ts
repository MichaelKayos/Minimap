/** Die Einladung zum Koppeln: höchstens eine offene, und jedes Ende steht genau einmal im Protokoll. */
import { randomInt } from 'node:crypto'
import type { InvitationEnd, PairingLog } from './pairing-log'

/** Nach so vielen falschen Codes endet die Einladung: Sechs Ziffern ließen sich sonst durchprobieren. */
const MAX_WRONG_CODES = 5

const LIFETIME_MS = 30 * 60_000

export function invitations(notes: PairingLog) {
  let code = '',
    expiry = 0,
    wrong = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  /** Verbraucht den Code; was daraus wurde, hält der Aufrufer fest. */
  function take() {
    code = ''
    clearTimeout(timer)
  }
  /** Beendet die offene Einladung; eine schon beendete endet nicht noch einmal. */
  function end(cause: InvitationEnd, sender?: string) {
    if (!code) return
    // Schlief der Rechner, kommt der Timer erst nach dem, was sie jetzt beenden will.
    const expired = Date.now() >= expiry
    take()
    if (expired) notes.ended('expired')
    else notes.ended(cause, sender)
  }
  /** Der Code der offenen Einladung, sonst leer. */
  const current = () => (Date.now() < expiry ? code : '')
  return {
    current,
    take,
    end,
    open() {
      end('replaced')
      // Kurz genug zum Abtippen; der Zugang, den es dafür gibt, ist lang.
      code = String(randomInt(1_000_000)).padStart(6, '0')
      wrong = 0
      expiry = Date.now() + LIFETIME_MS
      // Ohne Timer stünde der Ablauf erst nach dem nächsten Versuch im Protokoll. Er hält die App nicht offen.
      timer = setTimeout(() => end('expired'), LIFETIME_MS)
      timer.unref()
    },
    /** Der Code zum Vergleichen. Eine abgelaufene Einladung endet hier, falls der Timer noch nicht kam. */
    check() {
      if (!current()) end('expired')
      return code
    },
    wrongCode(sender: string) {
      const left = MAX_WRONG_CODES - ++wrong
      notes.wrongCode(sender, left)
      if (!left) end('wrong-codes', sender)
    }
  }
}
