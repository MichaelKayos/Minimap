---
stage: verify
---

# 54: M15 · Vorlagen, Aufgaben und Freigabeoberfläche gestalten

**What to build:** Sechs Vorlagen mit elf fachlichen Abschnittsarten und anpassbarer Struktur anbieten.

**Type:** task

**Blocked by:** 53

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Jede Vorlage aus der Spezifikation anlegen. Umbenennen, Verschieben, Ausblenden und Wiedereinblenden erhalten Identität, Inhalt und Rechte nach Neustart.
- [x] Neue eigene Abschnitte beginnen privat ohne Automatik. Zugriff, Bestätigung, Grundkontext und Export separat konfigurieren. Bearbeiten entfernt kein Häkchen automatisch.
- [x] Ohne Aufgaben erscheint „Noch keine Aufgaben“ ohne Balken. Im bearbeitbaren Stand erste Aufgabe aus dem rechten Bereich anlegen. Zähler und optionale Priorität stimmen danach.
- [x] Sessionfreigaben und dauerhafte Leserechte je Konto anzeigen und einzeln widerrufen. Bestätigungsregeln und Abschnittsrechte bleiben getrennt.
- [x] Kurzfortschritt aus bestätigten Daten ableiten. Eine erledigte Aufgabe verschiebt kein Board-Ticket. Änderungen an Vorlagen lassen bestehende Stände unverändert.

## Comments

Welle 2 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D03, D16, D17, D20, D21, D34, D35, D42](../specs/m15-entscheidungen.md) · Dachkriterien 39.19, 39.20, 39.21

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

17.12.2026 · Gebaut in Welle 5 (c6ce9d3c6 bis af5230ab1), Prüfung am Ende. Aufgaben aus dem rechten Bereich werden sofort bestätigt. Dauerrechte sind nur über den Bestand belegt, weil die Route keine erteilt. Journeys „arbeitsstand-aufgaben“ und „arbeitsstand-ueber-neustart“ laufen erst in der Gesamtprüfung.

18.12.2026 · Gesamtprüfung: Nacharbeit: 1266df31d (Aufgaben und Vorlagen mit Prüfungen statt Casts), 4d4f7c3ab (Kurzansicht sperrt Aufgaben im abgeschlossenen und archivierten Stand, Grund als Wort, D42; `WorkContextBrief.test.ts`), ebbf10905 (Entwurf einer neuen Aufgabe bleibt nach Abbrechen), 3f24f64d6 (Kurzansicht mit Reviews und letzten Änderungen, Aufgaben im Inhalt). Offen: 54.4, dauerhafte Leserechte sind nicht erteilbar, Anzeige und Widerruf nur mit eingesetzten Daten belegt. Von Hand: E2E-Journeys `arbeitsstand-aufgaben` und `arbeitsstand-ueber-neustart` im Lauf des Orchestrators. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).

19.12.2026 · Nacharbeit G zu 54.4: a5db80db3 zeigt Sessionfreigaben und dauerhafte Leserechte in der Freigabenansicht und erlaubt, ein Dauerrecht zu erteilen und einzeln zu widerrufen (`WorkContextGrants.vue`, `WorkContextGrantGroup.vue`). 54.4 bleibt offen, solange 51.2 offen ist: Der Agent eines Dauerrechts ist nicht nachgewiesen (Agent gleich `providerId`). Das Ticket bleibt in der Bauspalte. Lokal grün: Typprüfung, ESLint und die betroffenen Unit-Tests (Stand f01a09bbf, nach dem Merge von origin/main); einzelne Tests scheiterten unter Last und liefen mit längerem Timeout grün. Maßgeblich ist der CI-Lauf des Pull-Request-Commits.

19.12.2026 · 54.4 abgehakt, mit 51.2. Nutzerentscheid: Als bestätigter Agent gilt der Hauptagent des Anbieters mit seinem Konto. Native Sessions starten versiegelt (`--safe-mode`, `--setting-sources ''`); eine Bindung kennt nur Session, Anbieter, Konto und Thread, Agentenprofile laufen nicht als native Session. Ein wählbares Profil mit Fingerabdruck wäre ein eigenes Feature außerhalb von M15. Damit sind alle Kriterien abgehakt; das Ticket geht in die Prüfspalte. Belege: `WorkContextGrants.vue`, `WorkContextGrantGroup.vue` mit ihren Tests aus a5db80db3, CI grün auf b272c3d14.
