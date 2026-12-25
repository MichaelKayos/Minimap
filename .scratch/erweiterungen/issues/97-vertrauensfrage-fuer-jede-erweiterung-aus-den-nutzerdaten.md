# 97: Vertrauensfrage für jede Erweiterung aus den Nutzerdaten

**What to build:** Eine Erweiterung aus den Nutzerdaten startet erst, wenn der Nutzer ihr vertraut hat, auch wenn ihr Manifest weder `services` noch `calls` nennt.

**Type:** task

**Blocked by:** 96

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 3 · Entscheidungen 86, 164, 213, 227, 269

Heute fragt Minimap nur bei Erweiterungen aus dem Projektordner; eine aus den Nutzerdaten ist ohne Frage bereit (`withTrust` in `src/main/ipc/plugins/user-extensions.ts` prüft nur `place === 'folder'`). Nach E86 hat der Fenster-Teil einer Erweiterung die Rechte des Besitzers. Darum muss die Frage vor agenten-zugriff/44 kommen. Ticket 74 legte sie bisher auf Erweiterungen mit `services` oder `calls` fest (E164); dieses Ticket zieht sie vor und gilt für alle (E269). 74 ergänzt danach, was die Frage zu Diensten und Operationen zeigt.

## Abnahmekriterien

- [ ] Eine Erweiterung aus den Nutzerdaten ohne Vertrauen startet nicht: Weder ihr Fenster-Teil noch ihr Haupt-Teil wird geladen oder ausgeliefert.
  - Prüfung: critical · Test je Teil mit einem Manifest ohne `services` und `calls` · manual
- [ ] Das Vertrauen gilt profilweit je Kennung und Hash des Inhalts (E227): Aus einem Fenster gegeben, gilt es in einer zweiten Umgebung; ändert sich eine Datei der Erweiterung, kommt die Frage erneut.
  - Prüfung: critical · Test mit zwei Umgebungen; Test mit geänderter Datei · manual
- [ ] Ohne Fenster lädt eine unvertraute Erweiterung nicht, eine vertraute lädt (E227).
  - Prüfung: critical · Test ohne Fenster, vertraut und unvertraut · manual
- [ ] Der Entwicklungsordner bleibt ausgenommen, solange `extension-development` an ist (E213).
  - Prüfung: standard · Test mit ein- und ausgeschalteter Erweiterung · manual
- [ ] Das Vertrauen lässt sich in den Einstellungen zurücknehmen und wirkt wie bei Erweiterungen aus dem Projektordner (96).
  - Prüfung: critical · Test des Zurücknehmens für die Nutzerdaten · manual
- [ ] Nach dem Update fragt Minimap für eine schon installierte Erweiterung aus den Nutzerdaten einmal; bis zur Antwort läuft sie nicht, ihre Daten und Einstellungen bleiben. `docs/breaking-changes.md` und `docs/erweiterungs-api.md` sagen es.
  - Prüfung: critical · Test mit einem Profil aus der Zeit davor; Dokumente im Diff · manual

## Comments

- 2026-12-25, angelegt nach E269 des Nutzers. Am Code gelesen, nicht ausgeführt. Einmaliges Fragen nach dem Update folgt aus E269, ist aber nicht ausdrücklich entschieden.
- 2026-12-25: Keine Entscheidung mehr offen (E269, E272), auf `ready-for-agent`; wartet auf 96.
