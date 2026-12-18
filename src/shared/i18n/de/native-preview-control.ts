export const nativePreviewControl = {
  title: 'Agentenzugriff',
  observe: 'Nur beobachten',
  test: 'Beobachten und testen',
  grant: '15 Minuten freigeben',
  revoke: 'Widerrufen',
  active: 'Zugriff aktiv',
  idle: 'Zugriff aus',
  ended: 'Zugriff beendet',
  expires: 'Bis',
  scope: 'Umfang',
  hint: 'Der Agent darf diesen lokalen Tab untersuchen, Bildschirmaufnahmen erhalten, Konsolenmeldungen lesen und lokale HTTP-Methoden, Pfade und Status prüfen. Schließe vorher vertrauliche Inhalte.',
  caution:
    'Der Agent darf auf dieser Website auch navigieren, klicken, Testtext eingeben, scrollen und die Darstellungsgröße ändern. Das kann Daten ändern.',
  failed: 'Zugriff nicht aktualisiert. Prüfe Tab und Projektrechte.',
  history: 'Letzte Schritte',
  progress: 'Läuft',
  states: { failed: 'Fehlgeschlagen', passed: 'Bestanden', completed: 'Abgeschlossen' },
  tools: {
    check_snapshot: 'Seitenausschnitt',
    check_inspect: 'Elementdetails',
    check_expect: 'Erwartung',
    check_capture: 'Aufnahme',
    check_logs: 'Konsole und Netzwerk',
    check_open: 'Navigation',
    check_click: 'Klick',
    check_type: 'Texteingabe',
    check_scroll: 'Scrollen',
    check_viewport: 'Darstellungsgröße'
  }
}
