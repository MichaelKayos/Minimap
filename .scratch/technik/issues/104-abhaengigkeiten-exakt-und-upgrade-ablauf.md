# 104: Abhängigkeiten exakt festlegen; Ablauf für Upgrades; Vorabversionen als Risiko führen

**What to build:** `package.json` hat 17 exakte Versionen und 21 Bereiche. Dieses Ticket legt alle exakt fest, beschreibt, wie ein Upgrade abläuft, und führt die Vorabversion von electron-builder so als Risiko wie ADR 0006 die von node-pty.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 5.2. Plan: [Fundament](../specs/fundament.md), Welle 1.

## Entwurf

- Vorbild: Obsidian, „Less is safer“ (Review 5.2, O8): alles exakt, die Lockdatei ist die Quelle, keine Install-Skripte, Upgrades selten und wie eine neue Abhängigkeit geprüft, mit Abstand zwischen Upgrade und Veröffentlichung.
- Alle Einträge in `dependencies` und `devDependencies` ohne `^`; die installierten Versionen aus `package-lock.json` übernehmen. `overrides` bleiben Bereiche, wo sie Lücken schließen.
- `docs/agents/` oder `docs/`: ein kurzer Abschnitt „Abhängigkeiten aktualisieren“: Changelog lesen, Unterabhängigkeiten ansehen, `allowScripts` nicht erweitern ohne Begründung, `npm run check:full`, Lizenzliste neu erzeugen.
- ADR: `electron-builder 27.0.0-alpha.17` im Paketweg, mit Grund und Bedingung für den Wechsel auf eine stabile Version.
- Ein Test in `tests/lint/`: Kein Eintrag in `package.json` beginnt mit `^` oder `~`.

## Abnahmekriterien

- [ ] `package.json` enthält nur exakte Versionen; `npm ci` und `npm ls --depth=0` sind grün.
- [ ] Der Test scheitert bei einem Bereich.
- [ ] Der Ablauf und der ADR sind geschrieben.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 5.2.
