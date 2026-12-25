---
stage: verify
---
# 06: Erstes Release 0.1.0 aus `release/spec.md`

**What to build:** Der Umfang aus der Tabelle „Freigabekriterien und wo sie stehen“ in [release/spec.md](../../release/spec.md) wird das erste Release `.scratch/releases/plan/0.1.0.md`; der Bereich `release` bleibt für seine Freigabekriterien und verweist auf die Release-Datei.

Plan: [Releases](../spec.md), D1, D3, D4, D7, D23; Festlegung 10.

**Anforderungen:** A6, A10

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `.scratch/releases/plan/0.1.0.md` hat `schema_version: 1`, `version: "0.1.0"`, `name: "Early Access"`, Status `in-progress` und kein `release_date`; der Text nennt die Herkunft (`release/spec.md`) (D1, D4, D7).
  - Prüfung: standard · der Leser aus 02 meldet die Datei als gültig · manual
  - Beleg: test · tests/unit/shared/releases/plan-files.test.ts › Release-Dateien des Repositorys › %s ist gültig, und kein Eintrag ist „nicht gefunden“ · 64486a380
  - Beleg: manuell · `.scratch/releases/plan/0.1.0.md` gelesen: Name, Status, Herkunft im Text, kein `release_date` · 64486a380
- [x] `scope` enthält als `- ticket:` jedes Ticket, das die Tabelle nennt: die eigenen (`release/01` bis `release/07`) und die anderer Bereiche; Bereiche wie `terminal/17` bis `terminal/21` sind einzeln ausgeschrieben, „u. a.“ ist mit den genannten Tickets aufgelöst (D3, D7).
  - Prüfung: standard · Abgleich der Einträge mit der Tabelle, Abweichungen unter `## Comments` begründet · manual
  - Beleg: manuell · Umfang mit der Tabelle in `.scratch/release/spec.md` abgeglichen: 47 Einträge, keiner fehlt · 64486a380
- [x] `criteria` enthält je Zeile der Tabelle „Freigabekriterien und wo sie stehen“ einen Eintrag mit ihrem Titel; nennt die Zeile genau ein Ticket, zeigt der Eintrag darauf, sonst steht er mit `done: false` da (D23).
  - Prüfung: standard · Abgleich der Einträge mit der Tabelle; der Leser aus 02 meldet kein Problem · manual
  - Beleg: manuell · Kriterien mit der Tabelle abgeglichen: 11 Zeilen, 11 Kriterien mit gleichem Titel, nur `release/04` und `release/07` als Ticket · 64486a380
- [x] Jeder Eintrag löst mit der Auflösung aus 02 gegen den Stand des Repositorys auf; kein Eintrag ist „nicht gefunden“. Ein Ticket, das es nicht mehr gibt, steht mit Grund unter `## Comments` statt im Umfang.
  - Prüfung: standard · ein Unit-Test oder Skript liest die echte Datei und findet keinen Eintrag ohne Ziel · manual
  - Beleg: test · tests/unit/shared/releases/plan-files.test.ts › Release-Dateien des Repositorys › %s ist gültig, und kein Eintrag ist „nicht gefunden“ · 64486a380
- [x] Tickets und `spec.md` der genannten Bereiche bleiben unverändert (D3); `release/spec.md` bekommt nur einen Verweis auf `.scratch/releases/plan/0.1.0.md`.
  - Prüfung: standard · `git diff` zeigt außerhalb von `.scratch/releases/` nur diese eine Zeile in `release/spec.md` · manual
  - Beleg: befehl · `git diff origin/main...HEAD -- .scratch ":!.scratch/releases"`: nur eine neue Zeile in `.scratch/release/spec.md` · 64486a380
- [x] `npm run check:fast` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual
  - Beleg: befehl · `npm run check:fast -- 893375eb1`: 250 Tests bestanden · 129982e1b
  - Beleg: befehl · `gh run view 51798102963`: „Entwurf grün“ · 64486a380

## Comments

- 2026-12-20, angelegt aus dem Grilling (Spec D1 bis D11).

- 2026-12-20 · Übergabe an den Autopilot.

- 2026-12-24 · Dazu die Freigabekriterien als `criteria` (D23).

- 2026-12-24 · gebaut in Welle 2 (Commits fe9d3732c, fe24119cc), Prüfung am Ende. Abgleich mit der Tabelle: 47 Einträge im Umfang, 11 Kriterien; kein genanntes Ticket fehlt. „u. a.“ in R06 ist mit den sieben genannten Tickets aufgelöst, R09 ausgeschrieben. `sessions/46` ist schon `resolved` und bleibt im Umfang, weil die Tabelle es nennt. `infrastructure/07` steht nur unter „Offene Entscheidungen“, nicht in der Tabelle, und ist nicht im Umfang. Abweichung vom fünften Kriterium: außerhalb von `.scratch/releases/` liegt neben der einen Zeile in `release/spec.md` auch der Test `tests/unit/shared/releases/plan-files.test.ts`; er wird rot, wenn ein eingeplantes Ticket umbenannt oder gelöscht wird.

- 2026-12-25 · Alle Kriterien auf 64486a380 belegt (CI-Lauf [51798102963](https://github.com/MichaelKayos/Minimap/actions/runs/51798102963) des Entwurfs-PR 284, „Entwurf grün“); in die Prüfspalte. Umfang und Kriterien sind von Hand mit der Tabelle abgeglichen, dafür gibt es keinen Test.
