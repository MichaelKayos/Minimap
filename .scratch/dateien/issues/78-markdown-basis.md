---
stage: verify
---

# 78: Vergleichsstände je Dokument auswählen

**What to build:** Öffnen, letzte Prüfung, Übergabe, Git HEAD und benannte Stände stehen als Vergleichsbasis bereit.

**Type:** task

**Blocked by:** 77

**Status:** ready-for-agent

M5 · Dokumentänderungen · [Spezifikation, Q44](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Datei und Version sind eindeutig zugeordnet. Fehlende oder noch nicht angelegte Stände sind erklärt.
- [x] Neue Datei ohne Git, gelöschter Stand und gleichnamige Dateien in getrennten Umgebungen liefern keine falsche Basis.

## Comments

- f133fd1f1 gebaut in Welle 8, Prüfung am Ende.
- 82837c9a8 behebt TS2322 in markdown-head.ts:28. Node-Typprüfung und Git-Tests 4/4 grün. Siehe [Vergleich](../../../docs/markdown-vergleich.md) und ADR 0020.
- npm run check auf 98800e622 meldete in tests/unit/shared/contract/client.test.ts:260 AssertionError zur Liste der Git-Funktionen. 6b411ec28 prüft auch markdownHead, gezielter Nachtest 21/21.
- 13. Dezember 2026 · Git und lokale Vergleichsstände in FilePreview.baselines.test.ts und markdown-head.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
