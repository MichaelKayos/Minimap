# 05: Sicherheitsrichtlinie und Prüfung am Release-Stand

**What to build:** Das Repository nennt einen Sicherheitskontakt und einen Ablauf für Meldungen, und am Release-SHA sind Abhängigkeiten, Lizenzen und die Electron-Checkliste geprüft.

**Type:** task

**Blocked by:** 01

**Status:** needs-triage

## Abnahmekriterien

- [ ] `SECURITY.md` nennt Kontakt, unterstützte Versionen und den Ablauf einer Meldung.
- [ ] `npm audit` am Release-SHA ist ohne offene hohe oder kritische Befunde, oder jeder steht begründet im Changelog.
- [ ] Die Lizenzliste der Drittanbieter ist vollständig (siehe `codebase-quality/08`) und liegt dem Paket bei.
- [ ] Die Punkte der Electron Security Checklist sind einzeln mit Beleg abgehakt und in `docs/` festgehalten.
- [ ] Regressionstests decken fremde Eingaben ab: Markdown, HTML-Vorschau, Canvas und Dateilinks lösen keinen privilegierten IPC-Aufruf aus und verlassen den Ordner nicht (Testfall A11).

## Comments

- 2026-12-10, angelegt aus der Produktrecherche vom 2026-12-10, Research-ID R08, Testfall A11. Vorhandene Härtung: `technik/181`, `technik/182`, `technik/184`, `technik/189`, `codebase-quality/88`.
