---
stage: verify
---

# 54: Mathematik offline mit KaTeX anzeigen

**What to build:** Inline- und Blockformeln bleiben auch ohne Verbindung lesbar.

**Type:** task

**Blocked by:** 45

**Status:** ready-for-agent

M2 · Markdown-Elemente · [Spezifikation, Q21, Q84, Q90](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] KaTeX wird nur bei Bedarf geladen. Lizenz und Einstiegskosten sind geprüft. Fehler lassen die Quelle sichtbar.
- [x] Fehlerhafte Formel, Währungszeichen, Code und große Gleichung im schmalen Feld testen.

## Comments

- fc0f4fcef gebaut in Welle 8, Prüfung am Ende.
- 33 Unit-Tests, Chromium offline, Build und Einstiegsbudget erfolgreich. KaTeX und die Schriften werden bei Bedarf geladen. [Größen und Lizenzen](../../../docs/markdown-erweiterungen.md).
- 13. Dezember 2026 · Formeln, Offlinebetrieb und Ladeverhalten in markdown-math.test.ts und markdown-formulas.web.mjs geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
