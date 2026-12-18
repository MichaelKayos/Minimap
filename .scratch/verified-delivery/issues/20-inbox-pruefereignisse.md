---
stage: verify
---

# 20: Inbox-Einträge ohne Zustellung

**What to build:** Einen stabilen Thread pro Ticket bereitstellen und lokale Prüfereignisse unabhängig von adressierten Nachrichten darin darstellen.

Plan: [Prüfen und Abnehmen](../spec.md), Q30, Q31, Q32, Q76. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** aenderungen-pruefen/05

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die erste gespeicherte Prüfnotiz legt genau einen Chat für Ordner und Ticket an. Weitere Ticket- und Zeilennotizen gehören in denselben Chat, auch nach erneutem Öffnen. Paralleles Speichern und Wiederholen erzeugt keine Duplikate.
- [x] Notizen und Korrekturen bleiben ihrem Ursprung zugeordnet. Eine Entfernung aus der Prüfung löscht keine veröffentlichten Nachrichten. Entwürfe erscheinen erst nach dem Speichern oder bestätigter Übernahme.
- [x] Den lokalen Prüfverlauf mit eigener Valibot-Variante als nicht zustellbaren Eintrag modellieren. Die bestehende messageSchema-Regel für mindestens einen Empfänger bleibt unverändert. Kein Platzhalterempfänger und keine Zustellung über einen Umweg.
- [x] Gleiche Ticketidentität in zwei Worktrees derselben Umgebung auflösen. Tests prüfen gleichzeitige erste Notiz, Bearbeitung, Löschung, Neustart, offline und Wiederholung ohne Duplikate. Keine Aktivierung von Agent oder Wächter durch diese Einträge.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · a10295f25 · gebaut in Welle 6, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
- 2026-12-17 Review-Befund behoben: Kaputter Notizeintrag sperrt nicht mehr die ganze Umgebung (4da97dde7)
- 2026-12-17 Review-Befund behoben: Neue Notiz mit fester ID wird nur einmal angelegt (4da97dde7, 762e9fe7a)
