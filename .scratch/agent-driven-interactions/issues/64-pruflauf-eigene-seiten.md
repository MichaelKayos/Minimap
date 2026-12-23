# 64: Prüflauf und Entwurfsvorschau für eigene Seiten

**What to build:** Lade das Paket vor dem Veröffentlichen in einem versteckten Gast, melde Ladefehler und Modellprüfung und zeige dem Nutzer eine Entwurfsvorschau.

**Type:** task

**Blocked by:** 12

**Status:** needs-triage

## Anlass

Folgeticket aus der Gesamtreview. Entscheidung des Nutzers vom 21.12.2026: Die Lücke wird ein Folgeticket, die Kriterien 2 und 4 von Ticket 12 bleiben offen, ebenso 12/3 (Entwurfsvorschau). Heute ist `render` in `src/main/interaction-mcp/publication.ts` (Zeilen 107 und 122) immer `skipped`, `model` immer `not_applicable` (`model-check.ts`), und die Antwortprüfung ist ein Wortvergleich (`package-resources.ts`, Zeile 192).

## Was zu bauen ist

Ein `PackageTrial`-Adapter lädt das Paket in einem versteckten Gast und liefert Ladefehler sowie das Ergebnis der Modellprüfung an die Veröffentlichung. Die Antwortprüfung ersetzt den Wortvergleich. Der Nutzer sieht vor der Freigabe eine Entwurfsvorschau der Seite.

## Abnahmekriterien

- [ ] `PackageTrial` ist ein Port mit Adapter im Hauptprozess; der Adapter lädt das Paket in einem versteckten Gast mit denselben Rechten und derselben Isolation wie die echte Seite (Ticket 10).
- [ ] `render` ist `ok` oder `failed` mit Grund aus einer geschlossenen Menge, nicht mehr immer `skipped`; `model` ist `ok` oder `failed`, nicht mehr immer `not_applicable`.
- [ ] Die Antwortprüfung in `package-resources.ts` prüft die Antwort gegen das Schema des Pakets statt per Wortvergleich; Test mit gültiger, ungültiger und fehlender Antwort.
- [ ] Ein Paket mit Ladefehler wird nicht veröffentlicht; die Meldung nennt den Fehler als Statuswort mit Grund, Test mit Fake-Adapter.
- [ ] Der Nutzer sieht vor dem Veröffentlichen eine Entwurfsvorschau (12/3); Texte nur aus den Katalogen de/en, keine erklärenden Hinweistexte.
- [ ] Ein Test mit dem echten Adapter (E2E oder Port-Konformität) lädt ein Beispielpaket und meldet den Ladefehler eines kaputten Pakets.

## Comments
