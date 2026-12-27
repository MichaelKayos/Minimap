---
stage: verify
---

# 80: Ein ⋯-Menü und Beenden in der Kopfzeile einer Agenten-Session

**What to build:** Die Kopfzeile einer Agenten-Session hat heute zwei ⋯: die Aktionen der Session (`NativeActions.vue`) und das Menü des Feldes (`PaneMenu.vue`, ohne Session). Daraus wird ein ⋯ wie bei einer Terminal-Session, mit Umbenennen, den Aktionen der Agenten-Session und Beenden. Beenden steht dazu als ■ in der Kopfzeile.

**Type:** bug

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die Kopfzeile einer Agenten-Session hat genau ein ⋯. Es ist das Menü des Feldes (`PaneMenu.vue`) und zeigt, in Abschnitten: Umbenennen; die Aktionen der Agenten-Session (Vorschau, Übergabe, Team, Automatisierung, dazu Änderungen, Terminal und Plan, wo sie heute erscheinen); die Einträge des Feldes; Beenden am Ende.
- [x] Jede Aktion öffnet denselben Dialog wie heute aus `NativeActions.vue`; Tastaturbedienung und Fokus wie im übrigen Menü des Feldes.
- [x] Beenden (`native.close`) steht im ⋯ und als ■ in der Kopfzeile, mit derselben Rückfrage wie heute auf der Kachel (`NativeManagement.vue`). Solange die Session nicht frei ist, ist es gesperrt und nennt den Grund („Unterbrich zuerst den laufenden Auftrag“).
- [x] Bei einer beendeten Agenten-Session steht statt Beenden „Verlauf lokal löschen“ im ⋯, mit der heutigen Rückfrage.
- [x] Rechtsklick auf die Kopfzeile öffnet dasselbe Menü.
- [x] Terminal-Sessions, Shells und übrige Felder behalten ihr Menü unverändert.

## Comments

- 2026-12-19: Gemeldet vom Nutzer („zwei ⋯, Agenten-Sessions lassen sich nicht beenden oder archivieren“). Entschieden: ein Menü im Feld (das des Feldes), Beenden im Menü und in der Kopfzeile. Beenden gab es schon auf Kachel und in „Beendet“ (`NativeManagement.vue`, Commit `fadba9719`), nicht in der Kopfzeile. Archivieren: [81](81-agenten-sessions-archivieren.md).
- 2026-12-19: Umgesetzt in PR #161 (`minimap/native-menue-ende-archiv`), CI grün auf `11e5670a0`. Lokal: gezielte Unit-Tests grün (60), Typen und oxlint grün; der volle `check:fast` brach mangels Speicher ab, die CI lief vollständig. Abweichung: Im Feld steht jetzt auch „In die rechte Seitenleiste“ wie bei Terminal-Sessions. Beenden steht erst im ⋯, wenn der Stand der Session bekannt ist (wie das ■). Ungeprüft von Hand: die App mit einer echten Agenten-Session (`npm run live`).
- 2026-12-19: Umnummeriert von 55 auf 80; die Nummer war im Bereich doppelt vergeben (M15 und main).
