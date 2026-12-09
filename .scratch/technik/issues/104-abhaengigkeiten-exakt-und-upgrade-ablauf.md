---
stage: verify
---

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

- [x] `package.json` enthält nur exakte Versionen; `npm ci` und `npm ls --depth=0` sind grün.
- [x] Der Test scheitert bei einem Bereich.
- [x] Der Ablauf und der ADR sind geschrieben.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 5.2.
- 2026-12-09, umgesetzt (Commit siehe `git log`). Alle 38 Einträge in `dependencies` und `devDependencies` sind exakt, auf die Versionen aus dem bisherigen `package-lock.json` (aus `node_modules` gelesen, `npm install --package-lock-only` hat nur die Angaben in `packages[""]` der Lockdatei nachgezogen). `npm ls --depth=0` vor und nach der Änderung ist zeilengleich (`diff` leer, auch nach `npm ci` auf dem rebasierten Stand). Keine Version geändert. Der Entwurf nannte 17 exakte und 21 Bereiche, zusammen 38; jetzt sind alle 38 exakt.
- `overrides` (`tar`, `js-beautify`) bleiben Bereiche, wie im Entwurf. `engines.node` (`^24 || ^26`) ist keine Abhängigkeit und blieb unverändert. `allowScripts` unverändert.
- Neu: `tests/lint/abhaengigkeiten-exakt.test.ts` (prüft `dependencies`, `devDependencies`, `optionalDependencies`, `peerDependencies`; erkennt `^`, `~`, `*`, Tags, `>=`, `1.x`; ein zweiter Fall zeigt, dass der Test bei Bereichen scheitert). Ablauf: `docs/abhaengigkeiten-aktualisieren.md`. ADR: `docs/adr/0013-electron-builder-27-alpha-im-paketweg.md` (es gibt kein `docs/adr/README.md`; Format und Nummer nach den vorhandenen ADRs).
- Abweichung/Lücke im ADR: Warum electron-builder 27 statt 26 nötig war, steht nirgends (Commit 398fdc7 nennt es nur). Der ADR sagt das offen und führt Ausstiegsbedingung und Prüfschritte; ob `electronFuses` oder `fileOptions` 27 voraussetzen, ist nicht geprüft. Wer es weiß, ergänzt den Grund.
- Der Ablauf nennt „Abstand zwischen Upgrade und Veröffentlichung“ als Regel („keine Fassung, die erst Tage alt ist“); eine feste Zahl von Tagen habe ich nicht festgelegt.
- `npm run check` (mit `VITEST_MAX_WORKERS=1`) auf dem auf `feature/fundament` (1debbb8) rebasierten Stand grün: 420 Testdateien, 4525 Tests bestanden. `npm run quality:change` und `check:full`/E2E habe ich nicht ausgeführt (nicht beauftragt); der Beleg „quality:change“ aus „Closing implementation tickets“ fehlt daher.
