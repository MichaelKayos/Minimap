export const nativeExtensions = {
  inspect: 'Server prüfen',
  propose: 'Agent nach Argumenten fragen',
  useReply: 'Letzte Antwort übernehmen',
  invalidReply: 'Die letzte abgeschlossene Antwort muss ausschließlich ein JSON-Objekt ohne Zugangsdaten enthalten.',
  proposal: (name: string, fields: string) =>
    'Schlage Argumente für ' +
    name +
    ' vor. Antworte nur mit einem JSON-Objekt. Nichts ausführen und keine Zugangsdaten einfügen. Pflichtfelder tragen ein Sternchen.\n' +
    fields,
  requires: 'Warte, bis der Chat frei ist, und wähle „Erst fragen“ für Dateiänderungen und Befehle.',
  noText: 'Keine Textausgabe.',
  parameters: 'Mit * markierte Felder sind erforderlich. Keine Zugangsdaten eingeben.',
  title: 'MCP-Werkzeuge',
  back: 'Zurück zu Werkzeugen',
  start: 'Einmal verbinden und Werkzeuge laden',
  working: 'Prüfe …',
  cancel: 'Abbrechen',
  review: 'Aufruf prüfen',
  call: 'Einmal erlauben und aufrufen',
  input: 'Argumente (JSON-Objekt)',
  schema: 'Eingabeschema',
  tool: 'Werkzeug',
  result: 'Ergebnis',
  failed: 'Werkzeug meldet einen Fehler',
  add: 'Ergebnis zum Entwurf',
  added: 'Zum Entwurf hinzugefügt',
  empty: 'Keine passenden Werkzeuge gemeldet.',
  partial: 'Einige Werkzeuge oder Ausgaben wurden ausgelassen.',
  again: 'Erneut prüfen',
  stdio:
    'Verbindung und Aufruf starten jeweils das angezeigte Programm mit deinen Benutzerrechten. Es kann Dateien ändern und das Netzwerk nutzen. Erlaube nur vertrauenswürdige Programme.',
  http: 'Verbindung zum lokalen Server. Erlaube nur vertrauenswürdige Ziele. Zugangsdaten und Browser-Cookies werden nicht gesendet.',
  confirm:
    'Prüfe Server, Arbeitsordner und Argumente. Das Werkzeug kann auch außerhalb deines Projekts wirken. Diese Freigabe gilt nur für einen Aufruf.',
  local: 'Die Ausgabe bleibt lokal, bis du sie zum Entwurf hinzufügst und versendest.',
  reasons: {
    busy: 'Ein Auftrag oder Werkzeug läuft noch. Warte auf den Abschluss.',
    denied: 'Prüfe Session-Zugriff, Projektvertrauen, Anmeldung und ausgewählte Rechte.',
    unavailable: 'Die gewählte Konfiguration oder das Programm ließ sich nicht lesen.',
    unsupported:
      'Nutze die CLI für externe Server, Anmeldungen oder nicht unterstützte Befehle. Der Chat unterstützt lokale Programme und lokale MCP-Adressen ohne Anmeldung.',
    changed: 'Server, Session oder Werkzeugliste haben sich geändert. Prüfe erneut.',
    invalid: 'Gib ein JSON-Objekt ohne Zugangsdaten oder Geheimnisse ein.',
    failed: 'Verbindung mit diesem MCP-Server fehlgeschlagen.',
    timeout: 'Zeitüberschreitung. Prüfe den Server vor einem neuen Versuch.',
    canceled: 'Warten auf den Server beendet.',
    unconfirmed:
      'Kein bestätigtes Ergebnis. Der Aufruf kann bereits ausgeführt worden sein. Vor einer Wiederholung prüfen.',
    'invalid-result': 'Antwortformat des Servers nicht unterstützt.'
  }
}
