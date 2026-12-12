# 107: Entscheidung: Signieren und Notarisieren vor einer öffentlichen Veröffentlichung

**What to build:** macOS ist ad hoc signiert, ohne Hardened Runtime und ohne Notarisierung; das Windows-Paket ist unsigniert; es gibt keine Aktualisierung aus der App. Für einen privaten Build reicht das. Vor einer öffentlichen Veröffentlichung ist zu entscheiden, was davon nötig ist und wer die Zertifikate hält.

**Type:** grilling

**Status:** ready-for-human — Entscheidung

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.3. Plan: [Fundament](../specs/fundament.md), Welle 1.

## Entwurf

- macOS: Apple-Entwicklerkonto, Hardened Runtime, Notarisierung; ohne sie warnt Gatekeeper.
- Windows: Zertifikat für Code-Signing oder Azure Trusted Signing; ohne es warnt SmartScreen.
- Aktualisierung: Obsidian trennt Hülle (Installer mit Electron) und App (`.asar`); die Hülle lässt sich dort nur von Hand erneuern, und ein Sicherheits-Update von Electron verlangte eine Neuinstallation (Review 5.3). Für Minimap später, aber die Entscheidung hängt am Signieren.

## Abnahmekriterien

- [ ] Die Entscheidung steht als ADR unter `docs/adr/`.
- [ ] Folgetickets für den gewählten Weg sind angelegt.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.3.
