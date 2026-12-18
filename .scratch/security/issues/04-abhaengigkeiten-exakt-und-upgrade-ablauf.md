---
stage: verify
---

# 04: Abhängigkeiten exakt festlegen; Ablauf für Upgrades; Vorabversionen als Risiko führen

**Früher:** `technik/104`

**What to build:** `package.json` hat 17 exakte Versionen und 21 Bereiche. Dieses Ticket legt alle exakt fest, beschreibt, wie ein Upgrade abläuft, und führt die Vorabversion von electron-builder so als Risiko wie ADR 0006 die von node-pty.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 5.2. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 1.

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
- 2026-12-09, Review: zurück in den Bau. Kriterien 1, 2 und 4 halten: alle 38 Einträge exakt und gleich Lockdatei, alter Lockdatei und `node_modules` (nichts hoch- oder herabgestuft), `npm ci` und `npm ls --depth=0` grün; der Test besteht und scheitert bei `"chokidar": "^6.0.0"` (danach `package.json` wiederhergestellt); `engines`, `overrides` und `allowScripts` unberührt, keine neuen Ausnahmen; `npm run check` am Stand 14b702b grün (Lauf des Koordinators); `npm run quality:change -- --base 14b702b~1` ohne Befund. Offen bei Kriterium 3:
  - ADR 0013 behauptet, den Grund für 27 habe „damals niemand festgehalten“. Das stimmt nicht: Commit 398fdc7 nennt ihn („npm audit meldete 29 Funde (10 hoch) … electron-builder ist erst ab 27.0.0-alpha.17 sauber“, verwundbare Unterabhängigkeiten wie minimatch/glob/tar). Der Entwurf verlangt die ADR „mit Grund“. Grund eintragen und die Ausstiegsbedingung daran knüpfen: Wechsel auf die stabile Fassung erst, wenn sie bei `npm audit` ebenso sauber ist (Prüfschritt `npm audit` ergänzen). Den Satz zu `electronFuses`/`fileOptions` als Grund streichen oder als Nebenfrage kennzeichnen.
  - Toter Link in beiden neuen Dokumenten: `docs/abhaengigkeiten-aktualisieren.md` und `docs/adr/0013-…` verweisen auf `0006-node-pty-1-2-beta-wegen-des-gemeinsamen-pty-helfers.md`; die Datei heißt `docs/adr/0006-node-pty-1-2-beta-wegen-gemeinsamem-pty-helfer.md`.
  - Danach `npm run quality:change` ausführen und den Beleg hier nennen.
- 2026-12-09, Nacharbeit nach dem Review (Branch `fund/technik-104b`, nur Dokumente und Ticket): ADR 0013 nennt jetzt den Grund aus Commit 398fdc7 (`npm audit` 29 Funde, 10 hoch; electron-builder erst ab 27.0.0-alpha.17 sauber, verwundbares minimatch/glob/tar); die Spekulation zu `electronFuses`/`fileOptions` als Grund ist gestrichen (sie bleibt nur als Prüfpunkt im Changelog-Schritt). Ausstiegsbedingung: die stabile Fassung muss bei `npm audit` ebenso sauber sein; `npm audit` ist Schritt 1 und 2 der Ausstiegsschritte und Teil von Schritt 5 des Ablaufs. Toter Link auf ADR 0006 in beiden Dokumenten auf `0006-node-pty-1-2-beta-wegen-gemeinsamem-pty-helfer.md` korrigiert; alle vier Links beider Dateien geprüft und vorhanden. Der frühere Kommentar „Grund steht nirgends“ oben ist damit überholt. Lauf: `npx vitest run tests/lint` 12 Dateien, 146 Tests bestanden; `npm run quality:change -- --base feature/fundament`: keine Befunde in 2 geänderten Dateien; `npm audit` im Arbeitsstand: 0 Funde. Der volle `npm run check` lief auf Anweisung nicht neu (nur Dokumente und Ticket geändert; Grün am Stand 14b702b laut Review).
- 2026-12-09, Review: resolved. Nacharbeit 2b46648 ändert nur `docs/adr/0013-…`, `docs/abhaengigkeiten-aktualisieren.md` und das Ticket. ADR 0013 nennt den Grund aus Commit 398fdc7 (`npm audit` 29 Funde, 10 hoch; electron-builder erst ab `27.0.0-alpha.17` sauber); die alte Lockdatei (398fdc7~1) bestätigt, dass electron-builder 26 über `app-builder-lib` und `@electron/*` minimatch, glob und tar zieht. Die Spekulation zu `electronFuses`/`fileOptions` als Grund ist weg (nur noch Prüfpunkt im Changelog-Schritt). Bedingung und Ausstiegsschritte 1–2 verlangen, dass die stabile Fassung bei `npm audit` ebenso sauber ist. Der Ablauf hat `npm audit` in Schritt 5. Alle vier relativen Links beider Dokumente zeigen auf vorhandene Dateien. Kriterien 1, 2 und 4 wie im ersten Review; Kriterium 3 hält jetzt. Beleg `quality:change` steht in der Nacharbeit (keine Befunde).
