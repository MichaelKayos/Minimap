# 05: Entscheidung: Signieren und Notarisieren vor einer öffentlichen Veröffentlichung

**Früher:** `technik/107`

**What to build:** macOS ist ad hoc signiert, ohne Hardened Runtime und ohne Notarisierung; das Windows-Paket ist unsigniert; es gibt keine Aktualisierung aus der App. Für einen privaten Build reicht das. Vor einer öffentlichen Veröffentlichung ist zu entscheiden, was davon nötig ist und wer die Zertifikate hält.

**Type:** grilling

**Status:** ready-for-human — Entscheidung

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.3. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 1.

## Entwurf

- macOS: Apple-Entwicklerkonto, Hardened Runtime, Notarisierung; ohne sie warnt Gatekeeper.
- Windows: Zertifikat für Code-Signing oder Azure Trusted Signing; ohne es warnt SmartScreen.
- Aktualisierung: Obsidian trennt Hülle (Installer mit Electron) und App (`.asar`); die Hülle lässt sich dort nur von Hand erneuern, und ein Sicherheits-Update von Electron verlangte eine Neuinstallation (Review 5.3). Für Minimap später, aber die Entscheidung hängt am Signieren.

## Abnahmekriterien

- [ ] Die Entscheidung steht als ADR unter `docs/adr/`.
- [ ] Folgetickets für den gewählten Weg sind angelegt.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.3.
- 2026-12-12, aus `updates/01`: Selbst aktualisieren mit `electron-updater` ist entschieden ([ADR 0020](../../../docs/adr/0020-selbst-aktualisieren-mit-electron-updater.md)). Ad hoc signiert bekommt macOS nur einen Hinweis; volles Update unter macOS braucht eine Developer ID. Windows aktualisiert sich auch unsigniert (SmartScreen warnt nur bei der ersten Installation).
