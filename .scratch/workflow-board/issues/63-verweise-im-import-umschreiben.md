---
stage: verify
---

# 63: Verweise im Import umschreiben

**What to build:** Wikilinks im Text, die auf andere importierte Einträge zeigen (`[[Name]]`, `[[Name|Text]]`), werden beim Import zu relativen Markdown-Links auf die neue `spec.md` oder das neue Ticket; andere Wikilinks bleiben unverändert ([Spec](../specs/anforderungen-importieren.md), Offene Fragen).

**Type:** task

**Blocked by:** 60

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Ein Wikilink auf einen importierten Eintrag öffnet nach dem Import das richtige Ticket oder Feature; Text nach `|` bleibt der Linktext.
  - Prüfung: standard · Unit-Test je Form, Klick im Board · manual
  - Beleg: test · rewrite-links.test.ts, requirements-import.links.test.ts (Link führt zu vorhandener Datei, auch nach Neunummerierung) · ff7d7d2fc
- [x] Wikilinks auf nicht importierte Dateien, in Codeblöcken und im Abschnitt `## Herkunft` bleiben unverändert.
  - Prüfung: standard · Unit-Test · manual
  - Beleg: test · rewrite-links.test.ts (ohne Ziel, Bild, Codeblock, Inline-Code, Herkunft) · ff7d7d2fc

## Comments

- 19.12.2026: gebaut in Welle 3 (d605a52f2, 65fc2e489, 4605ef0e8). Prüfung: `npm run check:fast` (nur bekannte Last-Flakes und EPERM in extension-trust), `npm run quality:change` Exit 0, CI grün in PR #122 (Lauf 50436480510, ff7d7d2fc). Von Hand prüfen: Import eines echten Vaults im Dialog, Teil-Import und erneuter Import.
