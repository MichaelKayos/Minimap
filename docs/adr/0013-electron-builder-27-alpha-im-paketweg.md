# electron-builder 27.0.0-alpha.17 im Paketweg

Die App packt mit electron-builder `27.0.0-alpha.17`, genau festgelegt, also mit einer Vorabversion. Sie liegt im Weg jedes Pakets (`build:win`, `build:linux`, `install-app`, `check:full`). Eingeführt wurde sie mit dem Wechsel auf Playwright und `@xyflow/vue` (Commit 398fdc7); einen Grund, der gerade 27 verlangt, hielt damals niemand fest. `electron-builder.yml` nutzt `electronFuses` (Ticket technik/102) und je Plattform eigene `fileOptions`-Listen; ob diese Schlüssel eine Fassung 27 voraussetzen, ist nicht geprüft.

Das Risiko: Eine Alpha darf ihr Verhalten ohne Ankündigung ändern, und ein Fehler im Paketbau fällt erst beim Paketieren auf, nicht in `npm run check`. Wie bei node-pty ([ADR 0006](0006-node-pty-1-2-beta-wegen-des-gemeinsamen-pty-helfers.md)) ist darum die Fassung genau festgelegt (ohne `^`), und kein Upgrade geschieht nebenbei. `scripts/check-win-package.mjs`, `scripts/check-linux-package.mjs` und `check:full` prüfen das gebaute Paket.

**Offen: der Weg zurück auf eine stabile Fassung.** Sobald electron-builder 27.0.0 (oder später) stabil erscheint:

1. In `package.json` genau diese Fassung eintragen, `npm install`, danach `npm ls electron-builder` ohne Fehler. Changelog zwischen Alpha und stabiler Fassung lesen, besonders zu `electronFuses`, `fileOptions` und `nativeModules`.
2. `npm run check:full` unter Windows und Linux; auf einem Mac `npm run install-app` und `npm run check`. Die Pakete mit denen der Alpha vergleichen (Größe, `licenses/`, Fuses).
3. Lizenzliste neu erzeugen (`node scripts/licenses.mjs`), siehe [Abhängigkeiten aktualisieren](../abhaengigkeiten-aktualisieren.md).
4. Diese ADR als ersetzt markieren.

Bis dahin prüft niemand von selbst, ob es die stabile Fassung schon gibt; wer ein Paket baut, schaut vorher nach (`npm view electron-builder dist-tags`).

Entschieden am 9. Dezember 2026.
