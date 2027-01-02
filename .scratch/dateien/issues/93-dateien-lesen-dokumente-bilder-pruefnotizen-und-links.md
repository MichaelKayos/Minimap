---
stage: verify
---

# 93: Dateien lesen: Dokumente, Bilder, Prüfnotizen und Links

**What to build:** Fenster, CLI und Agenten lesen Dokumente, Bilder, Prüfnotizen, Ausschnitte und Links eines Ordners über dieselben Operationen, auch ohne Fenster.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 95, 96

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 116, 126, 97, 107, 267, 278

**Anforderungen:** A2, A4, A5

Einträge (11): `explorer.linkTarget`, `explorer.existingFiles`, `preview.reviewSource`, `preview.reviewCurrent`, `preview.markdownCurrent`, `preview.externalImage`, `preview.documentImage`, `preview.reviewNotes`, `search.linkExcerpt`, `search.markdownLinks`, `search.markdownSuggestions`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-dateien.md), Gruppe D1. In keiner Gruppe stehen `explorer.showMenu`, `preview.openFile` („im System öffnen“, E116), `preview.readMarkdownDraft` und `preview.writeMarkdownDraft` (Entwürfe, E122): Sie bleiben fensterprivat. Den Pfad für „im System öffnen“ liefert `explorer.linkTarget`.

## Abnahmekriterien

- [x] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
  - Beleg: test · Katalog, Fenster und CLI in `kernel-operations.test.ts`, `face-parity.test.ts` und `serve-core.files.test.ts` (Vitest in CI bestanden) · 6d2754e9a9
- [x] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
  - Beleg: commit · Dienstprüfung in den Kommentaren und Zuordnung in `architecture/research/einordnung/a-dateien.md` (geprüft) · 6d2754e9a9
- [x] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
  - Beleg: test · Getrennte Umgebungen und Betrieb ohne Fenster in `serve-core.files.test.ts` (Vitest in CI bestanden) · 6d2754e9a9
- [x] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen; keine Antwort enthält ein Geheimnis (Schlüssel, Token).
  - Prüfung: standard · Test je Art von Aufrufer und Stufe · manual
  - Beleg: test · Stufen der beiden Aufruferarten in `files/levels.test.ts` und Schutz der Daten in `data-folder/entries.platform.test.ts` (Vitest in CI bestanden) · 6d2754e9a9
- [x] Ein Pfad außerhalb des Ordners des Aufrufers (auch über `..` oder einen Link) antwortet mit einem geschlossenen Grund.
  - Prüfung: critical · Test mit Pfaden nach außen und mit einem Link · manual
  - Beleg: test · Pfadgrenzen und Verweise in `files/read-handlers.test.ts` und `data-folder/entries.platform.test.ts` (Vitest in CI bestanden) · 6d2754e9a9
- [x] `preview.externalImage` lädt nur, was die gespeicherten Regeln (`markdownImageAccess`) erlauben; das Feld `once` nimmt das Tor nur von `owner` an.
  - Prüfung: critical · Test je Art von Aufrufer mit `once: true` · manual
  - Beleg: test · Bildfreigabe und Umleitung in `files/levels.test.ts` und `files/read-handlers.test.ts` (Vitest in CI bestanden) · 6d2754e9a9
- [x] `search.markdownLinks` und `search.markdownSuggestions` lesen den Index der Umgebung aus 96; zwei Aufrufer bekommen dieselbe Antwort.
  - Prüfung: standard · Test mit Fenster und CLI gegen einen Ordner unter `fixtures/` · manual
  - Beleg: test · Gleiche Links und Vorschläge für Fenster und CLI in `serve-core.files.test.ts` (Vitest in CI bestanden) · 6d2754e9a9
- [x] Für jeden anderen Aufrufer als `owner`, gleich mit welcher Stufe, geht jede Operation der Gruppe durch die Regel zu Minimaps Datenordner (agenten-zugriff/65; E267, E278). `explorer.existingFiles`, `search.linkExcerpt`, `search.markdownLinks` und `search.markdownSuggestions` nennen daraus keinen Namen und keinen Pfad. Nur darin dürfen sich die Antworten zweier Aufrufer unterscheiden.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: je Operation eine Zeile mit Probe · manual
  - Beleg: test · Proben je Operation in `tests/files/data-folder-file-reads.ts` und `data-folder/entries.platform.test.ts` (Vitest in CI bestanden) · 6d2754e9a9

## Comments

- 2027-01-02 (#55). Die [Architekturtests](https://github.com/Luis85/Minimap-Fork/actions/runs/53228812135) und der [App-Rahmen](https://github.com/Luis85/Minimap-Fork/actions/runs/53234217039) zeigten falsche Abhängigkeiten. Die Dateischemas gehören jetzt zur Domäne. Allgemeine Werte teilen sich Rahmen und Bereiche. Der Besitzervergleich nutzt `isOwner`. Nach dem [CLI- und Fenstertest](https://github.com/Luis85/Minimap-Fork/actions/runs/53235401925) verwendet `files.watch-folder` das Argument `path`, damit `--folder` die Umgebung wählt. Die Fensterprobe registriert dieselbe Verbindung wie der Aufrufer. 50 gezielte Tests und die getrennte Wiederholung aller neun Tests in `compose-routen.test.ts` bestanden. Bei der lokalen Parallelprüfung auf Zwischenständen scheiterten ein Typprüfschritt, 31 Unit-Tests und 26 von 335 E2E-Fällen. Bei der E2E-Wiederholung blieben fünf Fälle offen. Die [CI für 6d2754e9a9](https://github.com/Luis85/Minimap-Fork/actions/runs/53246114154) bestand mit allen fünf Unit-Gruppen, Coverage, Linux-E2E sowie Windows und macOS. Auch `npm run check:push` und `npm run quality:change` bestanden.

- 2027-01-02 (#55). Die [Typprüfung](https://github.com/Luis85/Minimap-Fork/actions/runs/53227649261/job/164833134653) meldete `TS2379` und `TS2740` für die Fensterhilfe. Sie braucht den vollständigen Dateiport für die Bildressourcen.

- 2027-01-02 (#55). Die [erste Schnellprüfung](https://github.com/Luis85/Minimap-Fork/actions/runs/53226260684/job/164828608953) meldete `Unused exports (2)` und `Boundary violations (2)`. Die zwei nur im Katalog benötigten Exporte sind jetzt lokal. Die Tests bauen Vorschau und Explorer über dieselbe Fensterhilfe auf. Die lokale Prüfung `quality:change` meldet danach keinen neuen gesicherten Befund.

- 2027-01-02 (Dienstprüfung vor dem Bau, #55). Alle elf Einträge aus D1 lesen ab `see` und antworten als Ergebnis. Entwürfe der Dokumentprüfung und die einmalige Bildfreigabe bleiben dem Besitzer vorbehalten. Der Index aus 96 gehört der Umgebung und filtert geschützte Verweise auch im Linkkontext. Die Sammelabfrage `existingFiles` bewahrt die Reihenfolge und gibt für unzugängliche Ziele je Eintrag `null` zurück. Bilder gehen als Base64 durch die Tür, deren Antwortgrenze von 4 MiB auch hier gilt.

- 2026-12-25 (Prüfung der Einordnung von #79, PLAN79-2): Das letzte Kriterium kam dazu. Bisher wies das Ticket nur Pfade außerhalb des Ordners ab; persönliche Whiteboards wären über ihren Pfad lesbar oder änderbar gewesen, sobald das Profil in der Umgebung liegt oder umgekehrt. Geschützt ist nur, was E267 nennt, nicht das übrige Profil. Die Prüfung baut 96, das vor 93, 97 und 94 kommt.
- 2026-12-25 (zweite Prüfung der Einordnung von #79): Die Art `plugin` bringt erst agenten-zugriff/48, das hier kein Blocker ist. Die Regel fragt darum nur, ob der Aufrufer `owner` ist: Jede spätere Art ist ohne weitere Änderung ausgeschlossen, und der Test umfasst die Arten, die es beim Bau gibt.
- 2026-12-25 (Art-Director, E278): Letztes Kriterium auf die eine Regel umgestellt (E278). Was vorher galt und was jetzt gilt, steht in [agenten-zugriff/65](../../agenten-zugriff/issues/65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md). Es liegt über agenten-zugriff/54 vor diesem Ticket.
