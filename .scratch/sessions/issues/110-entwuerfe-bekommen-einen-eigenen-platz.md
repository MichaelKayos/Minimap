# 110: Entwürfe bekommen einen eigenen Platz

**What to build:** Entwürfe liegen in einer eigenen Datei im Profil, je Composer einer. Vorhandene ziehen ohne Verlust um, der alte Stand bleibt als Sicherung.

**Type:** task

**Blocked by:** 105

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 5, [Paket 20](../../architecture/pakete/20-session-kern-zielbild.md) Schritt 3 · Entscheidungen 367, 382

**Anforderungen:** A25, A28

Der Entwurf ist heute ein Feld am Chat (`draft` in `src/main/ports/native-history.ts`, geschrieben über `saveDraft` in `native-sessions.ts`). Ohne Session gibt es darum keinen Platz für ihn; der Entwurf vor dem Start lebt nur im Speicher des Fensters (`handOver` in `src/renderer/src/stores/native-chat.ts`).

Achtung: `native-sessions.json` liest die App als Ganzes streng (`decodeNative` in `src/main/adapters/app-data/native-history.ts`). Ein einziges unbekanntes Feld macht für eine ältere App alle Chats unlesbar. Dasselbe gilt für einen neuen Wert in einer geschlossenen Liste. Darum kommt dort weder ein neues Feld noch ein neuer Wert hinein, wie schon bei `native-owner-options.json`.

## Abnahmekriterien

- [ ] Eine eigene Datei im Profil führt Entwürfe mit eigener Kennung: für einen offenen Composer ohne Session und für einen Chat. Inhalt und Schutz gegen veraltetes Schreiben (`revision`, `previous`) bleiben, auch Vormerkungen, Plan und Prüfnotizen.
  - Prüfung: critical · Test je Teil von `savedDraft`; Test mit zwei Schreibern · manual
- [ ] Beim ersten Start ziehen vorhandene Entwürfe um. Der alte Stand bleibt in `native-sessions.json` unverändert. Ein Abbruch mittendrin und ein zweiter Start verlieren und verdoppeln nichts.
  - Prüfung: critical · Test mit Daten der Vorversion, Abbruch an jeder Stelle, zweimaligem Umzug · manual
- [ ] Eine ältere App liest danach alle Chats und den alten Stand der Entwürfe. Schreibt sie dort weiter und kommt der Nutzer zurück, geht keiner der beiden Texte verloren.
  - Prüfung: critical · Test hin, zurück und wieder hin mit geändertem Text · manual
- [ ] Ein Entwurf übersteht Neuladen, Neustart und Absturz bis auf die letzten Sekunden. Eine unlesbare Datei wird gesichert, und kein Chat geht dadurch verloren.
  - Prüfung: critical · Test mit beschädigter Datei; Test: Absturz kurz nach dem Tippen · manual
- [ ] Entwürfe liegen nur auf diesem Rechner, nie im Projekt, und kein anderer Aufrufer als das Fenster liest sie. Wer einen Ordner vergisst oder einen Chat löscht, löscht seine Entwürfe mit.
  - Prüfung: critical · Test je Art von Aufrufer; Test der Regeln in `folder-rules.ts` · manual
- [ ] Fenster und Handy zeigen einen vorhandenen Entwurf wie vorher an (`hasNativeDraft`).
  - Prüfung: standard · Bestehende Tests des Composers und der Liste laufen · manual

## Comments

- 2026-12-28 (Entwurf des Session-Dienstes): Der Entwurf am Handy bleibt auf dem Gerät (E382) und bekommt ein eigenes Ticket im Bereich `remote-control`; dieses Ticket baut nur den Rechner. Der Dienst selbst fasst Entwürfe nicht an.
- 2026-12-29, Architekt: Mit remote-control/375 in #372 liegt jeder Chat in einer eigenen Datei. Die Entwürfe bleiben dabei am Chat und ziehen hier aus den Dateien der Chats um, nicht mehr aus `native-sessions.json`.
- 2026-12-30: Vor dem Bau Ausgangslage und Umzug anhand der einzelnen Chatdateien neu prüfen.

- 2027-01-02 · In Fork #30 gebaut (`94bdcda451`). Gezielter Vitest-Lauf unter Linux mit 305 bestandenen Tests in 20 Dateien. Die Entwürfe liegen im Profil. `native-drafts.platform.test.ts` und `session-drafts.test.ts` prüfen das Speichern, `pr-drafts-reload.test.ts` das Neuladen. Der Linux-Test mit simuliertem Anbieter bestätigt den Neustart mit gespeichertem Entwurf. Offen bleiben die Abnahme mit einer echten älteren App, der Absturz unmittelbar nach der Eingabe und der Vergleich am Handy. Bei abweichenden Fassungen hilft die Anleitung in `docs/breaking-changes.md`.
