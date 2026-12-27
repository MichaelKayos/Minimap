---
stage: build
---

# 77: M15 · Prüfserie, Prüfchat und Nacharbeit im Arbeitsstand fortführen

**What to build:** Die bestehenden Abläufe für geführte Prüfung, Serien, Notizen und Einzelentscheidungen aus dem neuen Einstieg verwenden.

**Type:** task

**Blocked by:** 62, 76

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Ein Einzelaufruf startet oder ersetzt keine Prüfserie. Die explizite Auswahl enthält nur passende offene Tickets. Pause und Fortsetzen erhalten Prüfpunkt, Diff, Leseposition und Notizentwurf im selben Fenster.
- [x] Nur im ausdrücklich laufenden Serienablauf führt das Urteil zum nächsten Ticket. Keine gemeinsame Freigabe. Vom Backlog und von zwei Arbeitsständen aus ist dasselbe Ergebnis sichtbar. Keine automatische Änderung an Arbeitsstand, Agentenrechten oder Git.
- [x] Bei Kontowechsel, geändertem Patch, unbekannter Basis und Nacharbeit den bisherigen Prüfstand nicht als aktuellen Nachweis ausgeben. Die vorhandenen Abnahmesperren gelten auch für den M15-Einstieg.
- [ ] Der Prüfchat verwendet die gemeinsame rechte Fläche. Beim Schließen kehren vorheriger Inhalt, Fokus und Entwurf zurück. Zwei Tickets mit derselben Nummer und ein nativer Chat behalten getrennte Nachrichten und Identitäten.
- [ ] Eine Notiz bleibt lokal und verweist auf Prüfpunkt und Fassung. Erst ausdrückliches Senden kontaktiert einen Agenten. Bei Rückgabe den ausgewählten Chatstand und die Herkunft der Notizen prüfen. Kein ungefragtes Kopieren aus privaten Arbeitsständen.

- [x] D52 · Eine Serie bei A pausieren und B separat abnehmen oder zurückgeben. B entfällt in der Serie, die Oberfläche kehrt zum Aufrufer zurück. A bleibt samt Punkt und Entwurf pausiert, bis der Nutzer die Serie fortsetzt. Die letzte Einzelentscheidung hinterlässt keine leere fortsetzbare Serie.
- [ ] D53 · Beim Rückweg aus dem Prüfchat den vorherigen Inhalt nach aktueller Fensterbreite zeigen oder einklappen. Prüfchat und native Session behalten getrennte Entwürfe. Der Schalter öffnet den richtigen Entwurf.

## Comments

Welle 3 · [Abstimmung zu PR #68](../specs/m15-reviews.md) · [Prüfplan](../specs/m15-plan.md). Nachweise mit Rückkehr zum Ursprung, schmalem Fenster, Tastatur, fehlendem Zugriff und ungespeicherten Entwürfen.

17.12.2026 · Im Umsetzungslauf `feature/m15-arbeitsstaende` zurückgestellt: braucht den Prüffluss aus PR #68, der noch offen ist. [Lauf](../specs/m15-lauf.md).

18.12.2026 · Nicht mehr zurückgestellt: PR #68 ist in `main` (6b987b634), `main` ist in `feature/m15-arbeitsstaende` gemergt. Freigegeben im Lauf.

18.12.2026 · Gebaut in Welle 9 (b00de45c7, 4cd1663eb, Merge 9c074abf5), Prüfung am Ende. Offen: Kontowechsel nirgends modelliert (Kriterium 3); native Chatseite von Kriterium 4 ohne Test. Geändertes Backlog-Verhalten aus #68: Pause/Fortsetzen der Führung setzt die Serie nicht mehr fort, „Serie schließen“ führt zum Aufrufer – in der Gesamtprüfung bewerten. Prüfchat-Threads nur je Ticketpfad, nicht je Projekt.

18.12.2026 · Gesamtprüfung: Nacharbeit: 4d4f7c3ab (Prüfstand gilt nach Kontowechsel als veraltet, 77.3/S-79, `automatic-review.test.ts`, `wire-reviews.test.ts`), 7edf7e853 (Fortsetzen der Führung lässt die pausierte Serie wieder laufen, wie PR #68, `review-series-single.test.ts`). Offen: 77.1, Notizentwurf nicht geprüft, „Prüfung fortsetzen“ greift jede Serie des Fensters. 77.4, Prüfchat-Threads je Ticketpfad statt je Projekt, native Chatseite ohne Test. 77.5, Herkunft der Notizen und Chatstand bei Rückgabe ohne Test. D53, Breitenweg nur E2E oder live. Grenze zu 77.3: geänderter Patch und unbekannte Basis gelten über die geerbten Sperren aus PR #68, ein Test am M15-Einstieg fehlt wie bei 76.5. Von Hand: S-77, S-78 (Neustart mit pausierter Serie), Kontowechsel mit echtem Konto. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).
