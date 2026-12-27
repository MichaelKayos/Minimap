---
stage: verify
---

# 22: Nacharbeitsauftrag aus der Prüfung zusammenstellen

**What to build:** Den Rückgabedialog um eine bearbeitbare Zusammenstellung aus Beanstandungen, Bugverweisen, Belegen und Notizen erweitern.

Plan: [Prüfen und Abnehmen](../spec.md), Q19, Q22, Q24, Q32, Q51, Q67, Q73, Q76. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 08, 19, 21

**Status:** ready-for-agent

## Abnahmekriterien

- [x] „Umfang anpassen“ zeigt die vorausgewählten Beanstandungen, Bugs, zugehörigen Belege und Entwürfe. Der bearbeitete Auftrag bleibt bei Auswahländerungen erhalten. Nur die bestätigte Auswahl gelangt in den Kommentar. Die Chatverknüpfung ist optional und der Sessionstart am Knopf erkennbar (Q67).
- [x] Die Rückgabe bietet den gesamten Inbox-Chat als Kontext an (Q32, [08](08-pruefchat.md)). Ausgewählte Notiztexte und der Verweis auf den Verlauf sind gesondert sichtbar. Der Verweis bleibt aus dem Ticket erreichbar.
- [x] Die Rückgabe verknüpft auf Wunsch den ganzen Chat. Sie macht deutlich, dass die Verknüpfung auch frühere Fassungen umfasst. Wer eine Notiz abwählt, kann die Verknüpfung separat bestätigen. Die Vorlage „Nacharbeit“ kann dem gespeicherten Verweis folgen.
- [x] Nur explizit ausgewählte Inhalte gelangen in Kommentar und Auftragsvorschau. Gewöhnliche Notizen und gesamter Chat sind optional. Zugehörige Belege bei Abwahl entfernen, solange keine weitere Auswahl sie benötigt. Bereits gespeicherte Dateien bleiben bestehen.
- [x] Bei Chatwechsel, Abbruch der Sessionerstellung oder Textänderungen bleiben Auswahl und eigener Auftrag nachvollziehbar. Kein automatisches Überschreiben des editierten Textes. Der Knopf nennt den beabsichtigten Sessionstart.
- [x] E2E mit Beanstandung, verknüpftem Bug, Screenshot, normaler Notiz und Entwurf. Gegenprobe ohne Chat und ohne Session. Vorschau, Kommentar, Übergabe und Auswahl des historischen Stands vergleichen.
- [x] Tests prüfen den Einstieg aus Detail und Führung sowie die Rücknahme einer Beanstandung bei zusätzlicher normaler Notiz. Das unveränderte Quellticket bleibt bei abgebrochener Rückgabe in der Prüfspalte.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · b5e8c2c84, 562632f93, 0172b8ecb, ac7c59c2d · gebaut in Welle 12, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
- 2026-12-17 Review-Befund behoben: Noch nicht zugestellte Frage im verknüpften Prüfchat meldet „Frage im Prüfchat noch nicht zugestellt.“ statt „Notizen geändert“ (ef885b468)
