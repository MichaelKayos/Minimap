# 07: Reste des Deckels für Komplexität und CRAP entfernen

**What to build:** `judgeHealth` kennt nur noch „gemessen und ohne Befund“, „Befund“ und „nicht gemessen“; der Deckel `MAX_HEALTH_FINDINGS` und der Zweig „unter dem Deckel“ entfallen samt ihren Tests.

**Type:** task

**Status:** needs-triage

## Befund

- `scripts/quality/quality.mjs:43`: `MAX_HEALTH_FINDINGS = 0`, seit dem 12. Dezember 2026 fest (Kommentar `:36-41`).
- `scripts/lib/health-ceiling.mjs:26-35`: Der Zweig `found < max` mit dem Hinweis, den Deckel zu senken, ist mit `max = 0` unerreichbar; der Kopf der Datei (`:1-3`) beschreibt noch einen Deckel, „der nur fallen darf“.
- `tests/unit/scripts/health-ceiling.test.ts` prüft diesen Zweig weiter.
- Warum es stört: Toter Pfad in der Prüflogik; wer `quality.mjs` liest, sucht einen Deckel, den es nicht mehr gibt.

## Abnahmekriterien

- [ ] `judgeHealth` hat keinen Parameter für einen Deckel mehr; ein Befund ist ein Fehler, fehlende Coverage bleibt in der CI ein Fehler und lokal ein Hinweis.
  - Prüfung: standard · Tests in `tests/unit/scripts/health-ceiling.test.ts` decken die drei Fälle · manual
- [ ] Kommentare in `scripts/quality/quality.mjs` und `scripts/lib/health-ceiling.mjs` nennen keinen Deckel mehr.
  - Prüfung: standard · Inhalt verglichen · manual

## Comments

- 2026-12-18, Konsolidierung: überschneidet sich mit dem ersten offenen Kriterium von [56](56-fallow-blockierend.md) (früher `quality/13`: „der Deckel `MAX_HEALTH_FINDINGS` fällt als Konstante weg“). Wer dieses Ticket umsetzt, hakt dort mit ab.
