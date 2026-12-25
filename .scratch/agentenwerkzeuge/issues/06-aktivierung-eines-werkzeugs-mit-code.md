# 06: Aktivierung eines Werkzeugs mit Code

**What to build:** Ein Werkzeug im Ordner eines Agenten ist untätig, bis der Nutzer es im Fenster aktiviert; die Aktivierung gilt für den Hash über jede Datei seines Ordners.

**Type:** task

**Blocked by:** 05, agents-actors-and-personas/77

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 8 · Entscheidungen 29, 55, 61, 63, 93, 156

**Anforderungen:** A21, A23, A27, A28

ADR `0056-werkzeuge-von-agenten-mit-code-aus-dem-projekt`.

## Abnahmekriterien

- [ ] Vor dem Aktivieren sieht der Nutzer den Diff; die Oberfläche sagt als Wort, dass der Code mit den Rechten des Benutzerkontos läuft.
  - Prüfung: critical · Komponententest; Text aus dem Katalog `src/shared/i18n/` · manual
- [ ] Jede Änderung einer Datei des Ordners, auch nach `git pull`, lässt die Aktivierung ruhen und fragt erneut.
  - Prüfung: critical · Test mit geänderter und mit hinzugefügter Datei · manual
- [ ] Aktivieren und Widerrufen sind Operationen mit dem Merkmal „nur der Mensch“, liegen im Profil je Ordner und stehen im Journal der Erteilungen. Ist die Ablage unlesbar, gilt „nicht aktiviert“.
  - Prüfung: critical · Test über das Tor je Art von Aufrufer; Test mit beschädigter Datei · manual
- [ ] Ein Agent auf Autopilot schlägt ein Werkzeug über die Inbox des Nutzers vor und arbeitet ohne es weiter (E61).
  - Prüfung: standard · Test: Nachricht in der Inbox, kein Aufruf des Werkzeugs · manual

## Comments
