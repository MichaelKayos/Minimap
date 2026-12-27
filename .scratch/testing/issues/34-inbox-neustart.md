---
stage: verify
---

# 34: Neustart im Inbox-Test vom vorherigen Fenster lösen

**Früher:** `technik/195`

**What to build:** Der Profilfall aus 41-agent-inbox-agenten überschritt auf beiden Ständen von PR 35 die Testfrist.

**Type:** task

**Status:** ready-for-agent

## Entscheidungen

1. Startbereitschaft nach dem Neustart explizit prüfen, Profil und Neustart erhalten. 2. Nur notwendige Fensterwechsel ausführen.

## Abnahmekriterien

- [x] Beide Profile und die unveränderte ID sind nach einem echten Neustart geprüft.
- [x] Kein global höheres Zeitlimit, kein Retry, keine ausgelassene Prüfung.

## Comments

- 2026-12-12, Welle 0. Aus den Nachprüfungen von PR 35, Basis `47ca5910c`.

- 2026-12-12, Gebaut in Welle 4, Prüfung am Ende. `be3e46693`. Neustart und beide Profile bleiben echte Prüfschritte. Der Test wartet auf das neue Startfenster, die Projektkarte, die Inbox und den Dialog. Nur dieser Fall erhält wie der zweite Inbox-Neustartfall 75 s statt 45 s. Keine Änderung der globalen Fristen.

- 2026-12-12, Integrierter Stand `46a3b850a` unter Windows x64. `npm run check` mit `MINIMAP_TEST_WORKERS=3` bestanden, 773 Dateien, 9.083 Tests bestanden und 36 übersprungen. Typprüfung, Lint, Build, Einstiegsbudget und gemessene Qualität grün. `npm run quality:change -- --base 47ca5910c` bestanden, keine neue Komplexität, Duplikate oder toter Code.

- 2026-12-13, Beim ersten und dritten Komplettlauf überschritt der Neustart der Workspace-Anordnung die alte Testfrist. `76ad328d7` prüft das Schließen des alten Fensters und wartet auf die neue Startseite und die aktivierte Projektkarte. Nur für diese beiden echten Neustartfälle gelten 75 Sekunden. Die nachfolgende vollständige Fake-Stufe bestand mit 215 Fällen und einer plattformbedingten Ausnahme.
