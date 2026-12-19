/** Die Beispielinhalte des Clickdummys (composer/04): Fragen, Antworten und Dateien eines erfundenen Projekts „Nordlicht“. */

export interface Werkzeug {
  datei?: string
  befehl?: string
  ausgabe?: string
}

export interface Lauf {
  frage: string
  antwort: string
  werkzeuge?: Werkzeug[]
  bezuege?: unknown[]
}

export interface Sitzung {
  titel: string
  kontext?: number
}

export const dateien = ['src/auth/restore.ts', 'src/auth/login.ts', 'src/auth/session-store.ts', 'README.md']

export const langeDateien = [
  'src/authentication/session/restore-previously-confirmed-browser-session-after-restart.ts',
  'src/authentication/providers/device-code/poll-until-the-user-confirms-the-device-code.ts',
  'tests/unit/authentication/session/restore-previously-confirmed-browser-session-after-restart.test.ts'
]

export const antworten: Lauf[] = [
  {
    frage: 'Wie funktioniert die Anmeldung?',
    werkzeuge: [{ datei: 'src/auth/login.ts' }, { datei: 'src/auth/session-store.ts' }],
    antwort:
      'Die Anmeldung läuft in drei Schritten:\n\n1. Der Browser öffnet die Anmeldeseite des Anbieters.\n' +
      '2. Nach der Bestätigung schreibt `login.ts` das Token in den `session-store`.\n' +
      '3. Beim nächsten Start liest `restore.ts` das Token und prüft, ob das Konto noch gilt.'
  },
  {
    frage: 'Was passiert, wenn ich das Fenster schließe?',
    werkzeuge: [{ datei: 'src/auth/restore.ts' }],
    antwort:
      'Der Auftrag läuft weiter. Beim nächsten Öffnen lädt die App den aktuellen Stand und ergänzt die fehlenden Nachrichten.'
  },
  {
    frage: 'Laufen die Tests der Anmeldung durch?',
    werkzeuge: [{ befehl: 'npm test -- src/auth', ausgabe: 'PASS tests/unit/auth/login.test.ts\nPASS tests/unit/auth/restore.test.ts\n\nTests: 14 passed' }],
    antwort: 'Ja, alle 14 Tests der Anmeldung laufen durch.'
  },
  {
    frage: 'Gibt es eine Stelle, die ich vereinfachen sollte?',
    werkzeuge: [{ datei: 'src/auth/restore.ts' }, { datei: 'src/auth/login.ts' }],
    antwort:
      '`restore.ts` und `login.ts` prüfen das Ablaufdatum des Tokens je für sich. Eine gemeinsame Funktion `isExpired` ' +
      'in `session-store.ts` würde beide Stellen ersetzen:\n\n```ts\nexport function isExpired(token: Token, now = Date.now()) {\n' +
      '  return token.expiresAt <= now\n}\n```'
  }
]

/** Der Rest der Antwort im Zustand „läuft“, gestreamt nach dem Öffnen. */
export const fortsetzung =
  'Die Wiederherstellung steht in `restore.ts`. Ich lege dafür `restore.test.ts` an und prüfe zwei Fälle: ' +
  'ein gültiges Token öffnet die Session direkt, ein abgelaufenes öffnet die Anmeldung neu.'

/** Die Antwort auf eine neu gesendete Nachricht. */
export const neueAntwort =
  'Gern. Ich sehe mir zuerst die betroffenen Dateien an.\n\n' +
  '1. `restore.ts` liest das gespeicherte Token.\n' +
  '2. `session-store.ts` hält es zwischen zwei Starts.\n\n' +
  'Für den Test reicht ein Fake des Speichers; einen echten Anbieter brauche ich dafür nicht.'
