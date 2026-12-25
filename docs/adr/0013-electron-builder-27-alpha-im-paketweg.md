# electron-builder 27.0.0-alpha.17 im Paketweg

Die App packt mit electron-builder `27.0.0-alpha.17`, genau festgelegt, also mit einer Vorabversion. Sie liegt im Weg jedes Pakets (`build:win`, `build:linux`, `install-app`, `check:full`). Der Grund steht im Commit 398fdc7 (Wechsel auf Playwright und `@xyflow/vue`): `npm audit` meldete 29 Funde (10 hoch). electron-builder 26 zieht verwundbare Unterabhängigkeiten (minimatch, glob, tar); erst ab `27.0.0-alpha.17` ist es sauber. Eine stabile 27 gab es nicht. Die Wahl war also eine Alpha mit sauberem `npm audit` gegen eine stabile Fassung mit bekannten Lücken im Paketweg.

Das Risiko: Eine Alpha darf ihr Verhalten ohne Ankündigung ändern, und ein Fehler im Paketbau fällt erst beim Paketieren auf, nicht in `npm run check`. Wie bei node-pty ([ADR 0006](0006-node-pty-1-2-beta-wegen-gemeinsamem-pty-helfer.md)) ist darum die Fassung genau festgelegt (ohne `^`), und kein Upgrade geschieht nebenbei. `scripts/package/check-win-package.mjs`, `scripts/package/check-linux-package.mjs` und `check:full` prüfen das gebaute Paket.

**Offen: der Weg zurück auf eine stabile Fassung.** Sobald electron-builder 27.0.0 (oder später) stabil erscheint:

1. Bedingung: Die stabile Fassung ist bei `npm audit` ebenso sauber wie die Alpha (keine Funde über ihren Unterabhängigkeiten, auch keine neuen in `tar`, `minimatch`, `glob`). Sonst bleibt die Alpha.
2. In `package.json` genau diese Fassung eintragen, `npm install --save-exact`, danach `npm ls electron-builder` ohne Fehler und `npm audit` ohne neue Funde gegenüber vorher. Changelog zwischen Alpha und stabiler Fassung lesen, besonders zu `electronFuses`, `fileOptions` und `nativeModules`.
3. `npm run check:full` unter Windows und Linux; auf einem Mac `npm run install-app` und `npm run check`. Die Pakete mit denen der Alpha vergleichen (Größe, `licenses/`, Fuses).
4. Lizenzliste neu erzeugen (`node scripts/package/licenses.mjs`), siehe [Abhängigkeiten aktualisieren](../abhaengigkeiten-aktualisieren.md).
5. Diese ADR als ersetzt markieren.

Bis dahin prüft niemand von selbst, ob es die stabile Fassung schon gibt; wer ein Paket baut, schaut vorher nach (`npm view electron-builder dist-tags`).

Entschieden am 9. Dezember 2026.

**Nachtrag, 23. Dezember 2026.** Die Alpha ist bei `npm audit` nicht mehr sauber: `plist` 3.1.0 (GHSA-rwwr-mcmf-whxp) und `semver` 7.7 (GHSA-rfgr-cjwv-66j6) kamen als Funde dazu. `semver` behebt ein Override. `plist` bleibt, weil die betroffene Funktion in 3.1.0 fehlt; auch 27.0.0-alpha.18 nutzt noch 3.1.0. Einzelheiten stehen unter [Offene Funde](../abhaengigkeiten-aktualisieren.md#offene-funde).
