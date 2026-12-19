---
stage: build
---

# 12: Native Aufträge nach Fenster- oder Laufzeitverlust weiterführen

**What to build:** Aktive native Läufe über Renderer-Wechsel hinweg erreichbar halten und nach Verlust der Laufzeit nur mit positivem Anbieternachweis fortsetzen. Abbruch, unklarer Ausgang und alte Freigaben werden dabei nachvollziehbar behandelt.

**Type:** task

**Blocked by:** 05, composer/01, 09

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Nach Renderer-Neuladen, Feldwechsel oder erneutem Öffnen zeigt dieselbe UUID ihren Snapshot. Bereits bekannte Ereignisse werden dedupliziert. Ein aktiver Lauf streamt ohne zweiten Anbieter-Start weiter. Ein zweites Fenster derselben Umgebung kann ihn lesen und offene Entscheidungen sehen, ohne den Lauf zu übernehmen.
- [ ] Bei Provider-Disconnect gibt es eine begrenzte Wiederanbindungsphase. Ein bestätigter aktiver Lauf bleibt derselbe Lauf. Ein unklarer Ausgang wird mit letzter bestätigter Aktion angezeigt. Ein angeschnittener Stream, unbekannter Testausgang und Provider-Absturz nach Dateiänderung erzeugen weder Erfolg noch automatisches erneutes Senden. Tests decken Verlust vor und nach bestätigter Annahme ab.
- [ ] Nach App-Neustart ist der gespeicherte Verlauf lesbar. Fortsetzen prüft laufendes Konto, Anbieter-Thread, Arbeitsordner und Worktree-Belegung. Fehlender Thread, Kontowechsel oder verschwundener Worktree führen zu einem verständlichen Zustand. Eine frühere offene Freigabe ist ungültig. Wiederhergestellte Freigaben müssen aus einem bestätigten aktuellen Anbieter-Lauf stammen.
- [ ] **Unterbrechen** meldet zunächst den laufenden Abbruch. Erst Anbieterbestätigung oder festgestellter Verbindungsverlust lösen den Status ab. Offene Anfragen werden mit dem Lauf beendet. Ein Altergebnis nach Abbruch oder Wiederaufnahme ändert den neuen Lauf nicht und darf keinen Erfolg melden.
- [ ] Für letztes Fenster, App-Beenden und erzwungenes Ende ist die Auftragsbehandlung im Produkt festgelegt und im Test nachvollziehbar. Quit und Adapterabbau folgen dem bestehenden [Quit-Pfad](../../../src/main/quit/quit.ts) und dem [App-Lebenszyklus](../../../src/main/app/lifecycle.ts). Die bestehenden Terminal-Läufe bleiben in ihrem dokumentierten Lebenszyklus und werden in den Coexistenztests mitgeprüft.

## Comments
- d7b4521c, 452ad7fc, f19299be: gebaut in Welle 5, Prüfung am Ende.
- Integrierte Prüfung: Formatierung, Typprüfung und Lint bestanden. `npm run check` scheiterte in `npm test`: 13 fehlgeschlagen, 8587 bestanden, 34 übersprungen. Elf Zeitüberschreitungen in Regel-, CLI-, Setup- und Workflow-Tests. `delivery-crash.test.ts`: `expected '' to contain „Persistenzgrenze erreicht“`. `branch-watch.test.ts`: `expected 7 to be 5`. Alle sieben Fehler der Electron-Stufe bestanden im Einzeltest. [Paketabnahme und Grenzen](13-codex-paketabnahme.md).
- Nachlauf: `npm run quality:change -- --base 324d9e2c` bestanden. Die betroffenen Anwendungs- und Regeltests bestanden über getrennte Läufe. Der gemeinsame Prüfaufruf blieb rot, daher bleibt das Ticket in der Bauspalte.
