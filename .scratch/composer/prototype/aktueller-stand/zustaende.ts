/**
 * Zustände, Randfälle und Lastdaten des Clickdummys „Composer, aktueller Stand“ (composer/04). Jeder Zustand der
 * Agenten-Session ist eine eigene Session in den Daten; der Wechsel im Panel zeigt sie ohne Neuladen.
 */
import type { ClickdummyData, EdgeCase } from '@clickdummy/kit'
import { inboxDaten } from './inbox-daten'
import { nativeDaten, type Optionen } from './native-daten'

/** Der Chat der Inbox statt einer Agenten-Session. */
export const inboxState = 'inbox'

export const states: Record<string, string> = {
  antwort: 'Session: Antwort im Verlauf, frei',
  laeuft: 'Session: läuft',
  rueckfrage: 'Session: braucht dich (Rückfrage)',
  freigabe: 'Session: braucht dich (Freigabe eines Befehls)',
  warteschlange: 'Session: läuft, Nachrichten in der Warteschlange',
  entwurf: 'Session: Entwurf mit Bezügen und Zitat',
  leer: 'Session: neu, ohne Verlauf',
  beendet: 'Session: beendet',
  [inboxState]: 'Inbox: Chat mit zwei Agenten'
}

/** Titel der Session je Zustand: Inhalt der Beispieldaten, kein Text der App. */
export const titles: Record<string, string> = {
  antwort: 'Anmeldung verstehen',
  laeuft: 'Test für die Wiederanmeldung',
  rueckfrage: 'Anmeldung aufräumen',
  freigabe: 'Tests der Anmeldung',
  warteschlange: 'Aufrufe von restoreSession',
  entwurf: 'Doppelte Anmeldungen',
  leer: 'Neue Session',
  beendet: 'Anmeldung verstehen'
}

const optionen = (hash: string): Optionen => ({
  last: /(^|[#&])last(&|$)/.test(hash),
  langeNamen: /(^|[#&])lange-namen(&|$)/.test(hash),
  ohneSkills: /(^|[#&])ohne-skills(&|$)/.test(hash)
})

/** Die Daten hängen von Last und Randfällen ab; der Hash gilt beim Einhängen, ein Wechsel lädt neu. */
export const data: ClickdummyData = (sample) => {
  const gewaehlt = optionen(location.hash)
  nativeDaten(gewaehlt)(sample)
  inboxDaten(!!gewaehlt.last)(sample)
}

export const edgeCases: Record<string, EdgeCase> = {
  seitenleiste: { label: 'Schmal wie die Seitenleiste (380 px)' },
  'lange-namen': { label: 'Lange Dateinamen' },
  'ohne-skills': { label: 'Anbieter ohne Skills' }
}

export const hint =
  'Jeder Zustand ist eine eigene Session. Senden (Enter) spielt eine gestreamte Antwort ab; eine Rückfrage oder ' +
  'Freigabe beantworten setzt den Lauf fort. @ bietet Dateien an, / am Anfang Skills. Lastdaten: langer Verlauf, ' +
  'volle Warteschlange, viele Bezüge.'
