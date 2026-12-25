# 93: Dateien lesen: Dokumente, Bilder, Prüfnotizen und Links

**What to build:** Fenster, CLI und Agenten lesen Dokumente, Bilder, Prüfnotizen, Ausschnitte und Links eines Ordners über dieselben Operationen, auch ohne Fenster.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 95, 96

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 116, 126, 97, 107, 267, 278

**Anforderungen:** A2, A4, A5

Einträge (11): `explorer.linkTarget`, `explorer.existingFiles`, `preview.reviewSource`, `preview.reviewCurrent`, `preview.markdownCurrent`, `preview.externalImage`, `preview.documentImage`, `preview.reviewNotes`, `search.linkExcerpt`, `search.markdownLinks`, `search.markdownSuggestions`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/a-dateien.md), Gruppe D1. In keiner Gruppe stehen `explorer.showMenu`, `preview.openFile` („im System öffnen“, E116), `preview.readMarkdownDraft` und `preview.writeMarkdownDraft` (Entwürfe, E122): Sie bleiben fensterprivat. Den Pfad für „im System öffnen“ liefert `explorer.linkTarget`.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Ein Aufrufer unter der Stufe der Tabelle wird mit einem geschlossenen Grund abgewiesen; keine Antwort enthält ein Geheimnis (Schlüssel, Token).
  - Prüfung: standard · Test je Art von Aufrufer und Stufe · manual
- [ ] Ein Pfad außerhalb des Ordners des Aufrufers (auch über `..` oder einen Link) antwortet mit einem geschlossenen Grund.
  - Prüfung: critical · Test mit Pfaden nach außen und mit einem Link · manual
- [ ] `preview.externalImage` lädt nur, was die gespeicherten Regeln (`markdownImageAccess`) erlauben; das Feld `once` nimmt das Tor nur von `owner` an.
  - Prüfung: critical · Test je Art von Aufrufer mit `once: true` · manual
- [ ] `search.markdownLinks` und `search.markdownSuggestions` lesen den Index der Umgebung aus 96; zwei Aufrufer bekommen dieselbe Antwort.
  - Prüfung: standard · Test mit Fenster und CLI gegen einen Ordner unter `fixtures/` · manual
- [ ] Für jeden anderen Aufrufer als `owner`, gleich mit welcher Stufe, geht jede Operation der Gruppe durch die Regel zu Minimaps Datenordner (agenten-zugriff/65; E267, E278). `explorer.existingFiles`, `search.linkExcerpt`, `search.markdownLinks` und `search.markdownSuggestions` nennen daraus keinen Namen und keinen Pfad. Nur darin dürfen sich die Antworten zweier Aufrufer unterscheiden.
  - Prüfung: critical · Regeltest aus agenten-zugriff/65: je Operation eine Zeile mit Probe · manual

## Comments

- 2026-12-25 (Prüfung der Einordnung von #79, PLAN79-2): Das letzte Kriterium kam dazu. Bisher wies das Ticket nur Pfade außerhalb des Ordners ab; persönliche Whiteboards wären über ihren Pfad lesbar oder änderbar gewesen, sobald das Profil in der Umgebung liegt oder umgekehrt. Geschützt ist nur, was E267 nennt, nicht das übrige Profil. Die Prüfung baut 96, das vor 93, 97 und 94 kommt.
- 2026-12-25 (zweite Prüfung der Einordnung von #79): Die Art `plugin` bringt erst agenten-zugriff/48, das hier kein Blocker ist. Die Regel fragt darum nur, ob der Aufrufer `owner` ist: Jede spätere Art ist ohne weitere Änderung ausgeschlossen, und der Test umfasst die Arten, die es beim Bau gibt.
- 2026-12-25 (Art-Director, E278): Letztes Kriterium auf die eine Regel umgestellt (E278). Was vorher galt und was jetzt gilt, steht in [agenten-zugriff/65](../../agenten-zugriff/issues/65-minimaps-datenordner-bleibt-fuer-alle-ausser-dem-besitzer-zu.md). Es liegt über agenten-zugriff/54 vor diesem Ticket.
