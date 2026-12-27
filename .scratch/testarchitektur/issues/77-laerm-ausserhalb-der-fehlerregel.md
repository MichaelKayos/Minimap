# 77: Lärm in den E2E-Protokollen außerhalb der Fehlerregel

**What to build:** Die Ausgaben, die die Fehlerregel aus testarchitektur/75 nicht zählt, sind geklärt oder still.

**Type:** task

**Status:** needs-triage

Aus dem Bericht zu [testarchitektur/75](75-unerwartete-fehler-lassen-journey-scheitern.md):

- `clearStudio()` in `tests/e2e/jobs/17-produkte-im-studio-entwickeln/ausgangslage.mjs` löscht Dateien unter lebenden Gästen des Studios; die Gäste laden neu und melden 404 (`minimap-studio://page/index.html`, 22 je Lauf). Die Gäste sollten vorher schließen.
- „Unhandled pty write error EIO“ (macOS, `shell-uebersteht-das-neuladen`) und „Error sending from webContents: Render frame was disposed“ (Absturzfall) kommen nicht über den Logger und zählen nicht.
- Ein Fall, der nur im `afterAll` scheitert, bekommt keinen Trace (testarchitektur/73).
- Ein normales Beenden über `restartAfterLastWindowClosed` (`tests/e2e/support/system.mjs`) läuft als Absturz (`afterCrash: true`); die Spec gilt dann für die Impact-Messung als ungemessen, und der erste Trace-Teil fehlt.

## Abnahmekriterien

- [ ] Job 17 räumt ohne 404 auf.
  - Prüfung: standard · Protokoll eines Laufs von Job 17 · manual
- [ ] Die beiden Ausgaben ohne Logger sind erklärt: behoben, über den Logger geführt oder als harmlos begründet.
  - Prüfung: review · manual
- [ ] Normales Beenden in `restartAfterLastWindowClosed` misst und traced wie jedes Beenden.
  - Prüfung: standard · manual

## Comments
