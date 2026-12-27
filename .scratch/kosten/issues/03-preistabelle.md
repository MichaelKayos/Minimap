---
stage: verify
---

# 03: Preistabelle und geschätzte Kosten

**What to build:** Eine eingebaute, datierte Preistabelle je Modell rechnet Tokens in einen geschätzten Betrag in USD um. Der Nutzer kann sie lokal überschreiben.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die Tabelle steht als Datei in `src/shared/` mit Preisen je Modell für Eingabe, Ausgabe, Cache schreiben 5 min, Cache schreiben 1 h, Cache lesen und Server-Werkzeuge. Jeder Eintrag hat einen Stand (Datum) und eine Quelle (die Preisseite von Anthropic). Die Preise werden von dieser Seite übernommen, nicht aus dem Gedächtnis.
- [x] Modelle werden über ihre ID gefunden (etwa `claude-opus-5-5`, auch mit Datum). Aufschläge für `service_tier`, `speed` und `inference_geo` sind ausdrücklich ausgelassen; bisher kamen nur `standard`, `standard` und `global` vor. Andere Werte gelten als „Preis unbekannt“.
- [x] Der Preis richtet sich nach Provider und Modell: ein Eintrag gilt für einen Provider (Anthropic, Bedrock, Vertex, Gemini) oder für alle. Effort ändert den Preis je Token nicht, nur die Zahl der Tokens.
- [x] Ein unbekanntes Modell hat keinen Betrag. Angezeigt wird dann nur die Zahl der Tokens mit dem Hinweis „Preis unbekannt“, statt einer 0.
- [x] Eine lokale Datei im Benutzerdatenordner (`prices.json`) überschreibt einzelne Modelle oder fügt welche hinzu. Ist sie ungültig, gilt die eingebaute Tabelle, und es gibt einen Hinweis.
- [x] Meldet Claude Code selbst einen Betrag (`cost-state`, Ticket 01), steht er als „gemeldet“ neben dem geschätzten Betrag; keiner ersetzt den anderen. Gemeldete Beträge gibt es nur je Session und Modell; der Verlauf je Tag bleibt geschätzt. Der gemeldete Betrag ist von Claude Code nach Listenpreis berechnet (auch bei Abo) und enthält Hintergrundaufrufe, die nicht in den Transkripten stehen; die Einordnung sagt das. Meldet `cost-state` `hasUnknownModelCost: true`, steht der Hinweis dabei.
- [x] Unit-Tests für das Rechnen, die Suche nach dem Modell und das Überschreiben.

## Comments

- 2026-12-19: Gebaut in Welle 1 (implement-feature), Commits `63d5841bf`, `1ffe40b52`, `acbe84e7e`, `81d0913c9` auf `worktree-kosten-felder`. Preise von https://platform.claude.com/docs/en/about-claude/pricing (Stand 2026-12-19). Eingebaute Einträge gelten nur für `anthropic`; Bedrock und Vertex zeigen „Preis unbekannt“, bis ein eigener Preis eingetragen ist. Haiku 5.5 mit den Preisen bis 100k Tokens je Anfrage. Offen für die Prüfung: Die Buckets aus 02 tragen `service_tier`, `speed` und `inference_geo` noch nicht; bis dahin gilt jeder als Standard. Prüfung am Ende.

- 2026-12-19: Triage für den Bau (implement-feature, PR #118): Kriterien nach Ticket 01 angepasst. `prices.json` ist ein App-Datei-Eintrag in `APP_FILES` (Port `AppData`, Muster `src/main/sessions/started-from.ts`); der Leser gibt neben der Tabelle zurück, ob die Datei ungültig war, die Ansicht (06) zeigt den Hinweis. `prices.json` wird so gebaut, dass Ticket 08 sie schreiben kann.

- 2026-12-19: Fertig gebaut (implement-feature). CI grün: Lauf [50486303561](https://github.com/MichaelKayos/Minimap/actions/runs/50486303561) auf `0017f429c`. Nach dem Review: Stufe, Tempo und Ort (`service_tier`, `speed`, `inference_geo`) werden aus `usage` gelesen und als Preisbedingung genutzt, Nicht-Standard gilt als „Preis unbekannt“ (`04cf07e29`); die Einordnung des gemeldeten Betrags (Listenpreis, Hintergrundaufrufe, `hasUnknownModelCost`) ist vervollständigt (`fade05183`). Bekannte Grenzen: Eingebaute Preise nur für Anthropic, Bedrock und Vertex zeigen „Preis unbekannt“; Haiku 5.5 mit den Preisen bis 100k Tokens je Anfrage. Von Hand prüfen: Preise-Dialog mit einer eigenen `prices.json`.
- 2026-12-19, Review: abnehmen — Die eingebaute Tabelle stimmt in allen 21 Zeilen mit der Preisseite von Anthropic überein, und Suche, Rechnung, Aufschlagsregel, Überschreiben mit Hinweis und gemeldeter Betrag sind im Code und in grünen Unit-Tests belegt.
