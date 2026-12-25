/**
 * Der Einmalcode aus der Adresse des QR-Codes. Auf dem iPhone und iPad öffnet der Codescanner des Kontrollzentrums die
 * Seite in einer eigenen Ansicht mit getrenntem Speicher: Wer dort koppelt, ist in Safari nicht angemeldet, und der Code
 * ist verbraucht. Darum fragt die Seite dort erst und führt mit dem Code nach Safari.
 */
export interface Invitation {
  code: string
  /** Erst fragen, in welchem Browser gekoppelt wird. */
  ask: boolean
}

/** Hängt am Code, wenn die Adresse aus „In Safari öffnen“ kommt: Dort koppelt die Seite sofort. */
const IN_SAFARI = '-safari'

/** Ein iPad nennt sich „Macintosh“, hat aber einen Touchscreen. */
const isApplePhone = ({ userAgent, maxTouchPoints }: Pick<Navigator, 'userAgent' | 'maxTouchPoints'>): boolean =>
  /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && maxTouchPoints > 1)

export function invitationIn(hash: string, browser: Pick<Navigator, 'userAgent' | 'maxTouchPoints'>): Invitation {
  const [, code = '', chosen] = /^#(\d{6})(-safari)?$/.exec(hash) ?? []
  return { code, ask: !!code && !chosen && isApplePhone(browser) }
}

/** Öffnet die Seite in Safari, auch aus der Ansicht einer anderen App (Schema von iOS, seit iOS 17). */
export const safariAddress = (host: string, code: string): string => `x-safari-https://${host}/#${code}${IN_SAFARI}`
