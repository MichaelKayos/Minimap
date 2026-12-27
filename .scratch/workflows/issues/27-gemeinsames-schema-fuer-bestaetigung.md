---
stage: verify
---

# 27: Gemeinsames Schema für Bestätigung mit erneuter Prüfung

**What to build:** Ein Schema in `src/shared` für „Bestätigung gebunden an Ziel und Stand, vor der Wirkung neu prüfen“ mit einer reinen Prüfung `stillValid` und geschlossener Menge von Gründen, damit Workflows, Delegation und die Vorschläge der Draft-PRs dieselbe Regel nutzen.

**Type:** task

**Status:** ready-for-agent — später, nach agent-inbox/59

[agent-harness/04](../../agent-harness/issues/04-gemeinsame-bausteine.md) (Baustein A) · [Ergebnis](../../agent-harness/research/bausteine/ergebnis.md), Abschnitte 1 A und 3 · `src/shared/workflows/effects.ts` · `src/main/workflows/policy/index.ts`

Entscheidung des Nutzers am 2026-12-19: je Empfehlung ein Folgeticket im zuständigen Bereich, keine PR-Kommentare. Die Recherche fand fünf Fassungen derselben Regel (Workflows im Code, #100, #75, #79, #111 im Code) mit drei Namen für den Stand (`revision`, `version`/`baseVersion`, Basisrevision) und drei Lebensdauern der Freigabe. Empfehlung: das vollständigste Muster der Workflows als gemeinsames Schema, Anwenden bleibt beim Besitzer des Ziels.

## Abnahmekriterien

- [x] Ein Schema in `src/shared` (neben `src/shared/workflows/effects.ts`) beschreibt die Bestätigung: Ziel, Stand (ein Name: `revision`), Prüfsumme, Rechte, Ablauf. Es ist mit Valibot geschrieben, und die Workflows nutzen es statt ihrer eigenen Form.
  - Prüfung: standard · Unit-Test des Schemas · manual
  - Beleg: test · `confirmation.test.ts`; das Schema gilt nur für die Workflows; CI grün, Lauf 51337730037 · 126997e51
- [x] Eine reine Funktion `stillValid` prüft eine Bestätigung gegen den aktuellen Zustand des Ziels und liefert einen Grund aus geschlossener Menge: `stale`, `changed`, `denied`, `expired`. Die Gründe der Workflows (`target`, `budget`, `duplicate`) bleiben dort und sind vermerkt.
  - Prüfung: review · Unit-Test je Grund, Ergebnis ohne Ausnahme · manual
  - Beleg: test · `confirmation.test.ts` je Grund, `grants.test.ts`; CI grün, Lauf 51337730037 · 126997e51
- [x] Die Abweichungen der anderen Fassungen (#75 `conflict`, #111 Freigabe 8 h im Speicher, #100 Basisrevision, #79) sind in einer Tabelle dem gemeinsamen Schema zugeordnet; die offenen PRs können vor dem Bau darauf zeigen.
  - Prüfung: review · Tabelle im Ticket · manual
  - Beleg: commit · Zuordnungstabelle im Ticket · 126997e51

## Zuordnung der Fassungen

`confirmationSchema` in `src/shared/workflows/confirmation.ts` ist die Bestätigung der Workflows; nur sie nutzen es. Die Tabelle vergleicht die anderen Fassungen damit: `target`, `revision`, `checksum`, `rights`, `expiresAt`. Nur das Ziel ist Pflicht. Ein Teil, den nur eine Seite nennt, gilt in `stillValid` als Abweichung. Gelesen am 2026-12-23: #111, #75 und #100 sind gemergt und am Code geprüft, #79 ist offen und nur aus Recherche und Spec seines Branches übernommen.

| Fassung | `target` | `revision` | `checksum` | `rights` | `expiresAt` | Gründe → gemeinsamer Grund | Bleibt beim Besitzer |
|---|---|---|---|---|---|---|---|
| Workflows, Freigabe (`policy/ledger.ts` `permitted`) | `file` | keiner: Die Freigabe gilt je Datei, nicht je Fassung | keine; der Fingerabdruck des Profils steckt in jedem Recht | `keys` | `expiresAt`, lesbar, aber von keinem Weg gesetzt | `denied` für `denied` und `expired` | `testRun`, Budget |
| Workflows, Lauf (`policy/index.ts` `current`, `sameDefinition`) | `runId`, Kennung der Definition | `revision` des Auftrags | ganzer Inhalt der Definition | über die Freigabe | keiner | `stale`, `changed` | Prüfpunkt, Status, offener Aufruf (`stale`); `target`, `budget`, `duplicate` |
| #111, `src/main/sessions/mail-grants.ts` | Session, die senden darf | keiner | keine | `budget.targets` und `spawn` | `budget.expires`, 8 h, nur im Speicher | `permission-required` → `denied` und `expired` | Besitzer, Erlaubnis und Konto (`wrong-account`) im Augenblick, Aktionen und Starts (`rate-limited`), Lauf (`wrong-run`) |
| #75, Antwort, neue Fassung, Schließen (`src/shared/interactions/responses.ts`, `interaction.ts`, `versions.ts`) | Kennung der Interaktion | `version`, `baseVersion` oder `expected`; beim Schließen `revision` | keine | keine; `unauthorized` prüft die Verbindung | `expiresAt` der Interaktion, nicht der Bestätigung | `conflict` → `stale`; `expired` → `expired` | `conflict` für schon Beantwortetes und für denselben Schlüssel mit anderem Inhalt, `closed`, `unsupported` |
| #75, Quiz teilen (`quiz-share.ts`) | Versuch | Fassung des Quiz | bestätigte Nutzlast | Umfang `aggregate` oder `selected` | keiner | `conflict` → `changed` | höchstens einmal geteilt |
| #75, Dateien, Netz und Live (`file-access.ts` `GrantBinding`, `file-grants.ts`, `network-grants.ts`, `live-grants.ts`) | Interaktion, dazu `sessionId` | `version` | `target`: bei Dateien Pfad, Identität und SHA-256, beim Netz die ganze Anfrage; bei Live keine | Entscheidung je Datei oder Ziel, bei Live die Felder | keiner: einmalig oder bis Widerruf, nur im Speicher | kein Grund: Die Freigabe fällt weg, der Rahmen fragt neu | einmaliger Verbrauch |
| #100, Austausch (`src/shared/work-contexts/exchange.ts` `exchangeExpectSchema`, `src/main/work-contexts/exchange.ts` `drift`) | `target`, Prüfsumme des aufgelösten Ziels | `revision` | `digest` des Texts | keine | keiner | `content` → `stale` oder `changed`; `target` → `denied` | `file` (Dateiversion oder `absent`) ist ein zweiter Stand und bleibt eine eigene Prüfung; Reihenfolge Ziel, Datei, Inhalt |
| #100, Quellen (`sources.ts` `preparedSchema`) | Quelle | `revision` | `digest` | `sections` und `grant` | keiner | nicht einzeln geprüft | Freigabe je Session und Quelle, Widerruf |
| #100, Bestand (`model.ts` `WORK_CONTEXT_REASONS`) | Kennung des Stands | Ausgangsrevision | keine | keine | keiner | `stale` → `stale` | `operation-reused` gehört zur Zustellung genau einmal ([agent-inbox/59](../../agent-inbox/issues/59-gemeinsame-funktion-fuer-zustellung-genau-einmal.md)) |
| #79 (offen: Spec 34 im Branch gelesen; Tickets C05, C06, C29 nur aus der Recherche) | Bezugsobjekte des Vorschlags | „Stand“, ohne Feldname → `revision` | nicht spezifiziert | Rechte, bei der Übernahme erneut geprüft | nicht spezifiziert | ungenannt → `stale` („Neu prüfen“ führt zur Kontextwahl), `denied` | Übernahme je Bezugsobjekt |
| #280, Zugriffsregister der Agenten-API (`src/shared/agent-api/access.ts`), bewusst getrennt | Agent oder Client in einer Umgebung | keiner | keine | Stufe Aus, Ansicht, Sehen oder Steuern | 15 Minuten, 1 Stunde oder bis die App endet | `access-expired` → `expired`; `no-access`, `access-pending`, `access-revoked`, `outside-scope` → `denied` | Stufen, Widerruf, Vorrang der Person (`user-active`) |
| #100, Freigabe zwischen Sessions (`grantSchema` in `src/shared/work-contexts/access.ts`), bewusst getrennt | Session, Anbieterinstanz, Agent und Konto des Empfängers | keiner | keine | Nutzung als Ziel oder Quelle | keiner: je Session oder dauerhaft, bis Widerruf | nicht einzeln zugeordnet | Herkunft, Widerruf |

- Die Abbildung gilt nur in dieser Richtung. `conflict` in #75 heißt auch „schon beantwortet“ und „anderer Inhalt zum selben Schlüssel“, `permission-required` in #111 auch „nicht mehr der Besitzer“.
- `target`, `budget` und `duplicate` bleiben Gründe der Workflows: eine ungültige oder abweichende Zielangabe der Aufgabe, die Grenze des Laufs und die schon gebuchte Wirkung. Ein anderes Ziel in `stillValid` ist `denied`, weil dafür keine Bestätigung vorliegt.
- Eine abgelaufene Freigabe meldet der Workflow weiter als `denied`. `expired` steht nicht in `holdReasonSchema`; Läufe und Oberfläche bleiben unverändert.
- Umgestellt sind nur die Workflows. Die gespeicherte Form der Freigabe (`file`, `keys`, `testRun`, `expiresAt`) ist dieselbe wie vorher.

## Comments

- 2026-12-20, Triage: `ready-for-agent`, später (nach [agent-inbox/59](../../agent-inbox/issues/59-gemeinsame-funktion-fuer-zustellung-genau-einmal.md)). Regel der Triage für die gemeinsamen Schemas: gebaut wird nur, wo schon mindestens zwei Verbraucher gebaut sind. Hier erfüllt: Workflows und Delegation (#111) sind gebaut.
- 2026-12-23: Gebaut in Welle 2, Prüfung am Ende. Commits 521425807, 6743b1863. `confirmationSchema` und `stillValid` in `src/shared/workflows/confirmation.ts`. Die gespeicherte Form der Freigaben ändert sich nicht. Eine abgelaufene Freigabe melden die Workflows weiter als `denied`, weil ihr Vertrag `expired` nicht kennt.
- 2026-12-23, Klarstellung (abgeleitet): Gebaut ist die Bestätigung der Workflows, kein gemeinsames Schema für alle Bereiche. `confirmationSchema` und `stillValid` nutzt nur der Bereich Workflows. Das Zugriffsregister aus #280 und `grantSchema` aus M15 stehen jetzt in der Tabelle und bleiben getrennt: Sie erlauben einem Empfänger den Zugriff über Zeit, sie bestätigen keine einzelne Wirkung an einem Stand.
- 2026-12-23, Abgleich mit main: `confirmationSchema` ist die eigene Bestätigung der Workflows, kein gemeinsames Schema. `grantSchema` (M15) und das Zugriffsregister der Agenten-API bleiben getrennt. Im Code nur Kommentare geändert, Commit a3c016ea2.
- 2026-12-23, Prüfstand: CI grün, Lauf 51337730037 und `npm run quality:change` (Exit 0) auf 126997e51; bereit zur Prüfung.
