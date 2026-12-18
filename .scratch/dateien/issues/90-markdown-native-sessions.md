---
stage: verify
---

# 90: Markdown-Review an native Agenten-Sessions übergeben

**What to build:** Neben Terminal-Sessions können Nutzer einen geprüften Auftrag aus einem Markdown-Dokument als Entwurf in einen bestehenden oder neuen nativen Codex-Chat übernehmen.

**Type:** task

**Blocked by:** 87, 88

**Status:** ready-for-agent

Ergänzung zu Q40, Q46 und Q85 nach der Entscheidung des Nutzers, PR 34 lokal mit dem Markdown-Workspace zu verbinden. Die Auswahl der Session-Art gilt für diesen Auftrag. Die voreingestellte Session-Art bleibt erhalten.

## Abnahmekriterien

- [x] Neue und bestehende native Sessions sind von Terminal-Sessions unterscheidbar. Das Ziel gehört zur passenden Umgebung. Belegte oder nicht verfügbare Ziele werden nicht beschrieben.
- [x] Der Auftrag bleibt vor dem Senden bearbeitbar. Vorhandene Texte, Zitate, Anhänge und Dateibezüge gehen nicht verloren. Abbruch und bloßes Vorbereiten lösen keinen Agentenlauf aus.
- [x] Erst das ausdrückliche Senden nutzt die native Session. Veraltete Rückmeldungen, Laufwechsel, Fehler und doppelte Aktionen sind durch Tests mit simuliertem Anbieter abgedeckt.
- [x] Ein erfolgreicher Review-Auftrag speichert Dokumentstand und zugehörige Rückmeldungen. Eine Frage ersetzt keine bestehende Review-Basis.
- [x] Die Darstellung nativer Antworten bleibt ohne automatische Bildabrufe und externe Navigation. Sprachkataloge und bestehende Terminal-Wege bleiben erhalten.

## Comments

- Lokale Zusammenführung von [PR 34](https://github.com/MichaelKayos/Minimap/pull/34) am Stand ca887adc7 in 917d0b5f0. Kein Push oder GitHub-Merge.

- 07f0c553b gebaut in Welle 15, Prüfung am Ende.
- aa3758bbb prüft Berechtigungsprofil und vollständigen Entwurf vor dem Versand. 41 gezielte Tests sowie die Browserwege für Terminal und Codex mit simulierten Sessions bestanden. npm run check auf 35861350f brach bei ESLint max-lines in compose.ts (404), TerminalPane.vue (402), new-session.ts (405) ab. 38440cfe4 teilte die Komponenten auf. Nächster Lauf auf c43c643f0 mit 9646 bestanden, 34 übersprungen und zwei TestTimeoutError nach 5000 ms in EnvironmentView.drawer.test.ts und FilePreview.external.test.ts. Nach 70fa47638 bestanden beide Dateien gezielt.
- Der neue native Weg ist auf freie Codex-Chats im Projektordner begrenzt. Bestehende Entwürfe und Chats anderer Worktrees bleiben unberührt. Keine echte Anmeldung oder Session im Test.
- 13. Dezember 2026 · NativeHandoff.test.ts und markdown-overhaul.web.mjs prüfen Entwurf, Versionswechsel, Berechtigungsprofil und bestätigten Start mit simuliertem Anbieter. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
