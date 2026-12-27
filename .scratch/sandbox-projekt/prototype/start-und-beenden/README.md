# Clickdummy: Startseite und Beenden mit Sandbox-Projekten

Ticket [sandbox-projekt/01](../../issues/01-clickdummy-start-und-beenden.md), Entscheidungen in [specs/sandbox-projekt.md](../../specs/sandbox-projekt.md).

```
npm run clickdummy -- sandbox-projekt/start-und-beenden
npm run clickdummy:build -- sandbox-projekt/start-und-beenden   # eine Datei: dist/clickdummy.html
```

## Zustände (Hash)

- `#start`: Startseite mit zwei offenen Sandboxes (eine mit laufender Session und Worktree) und zwei Ordnern.
- `#leer`: keine Ordner, nur die beiden Knöpfe.
- `#verwaist`: Start nach einem Absturz; eine Sandbox „Verwaist“ mit Änderungen, eine „Nicht gelöscht“, in der eine Session außerhalb läuft (dort ist „Löschen“ aus).
- `#loeschen`: die Rückfrage vor dem Löschen einer verwaisten Sandbox.
- `#beenden`: die Rückfrage beim Beenden mit „Stoppen und löschen“ | „Behalten …“ je Zeile.
- Randfälle: `&aussen` (in `#beenden` eine Sandbox, in der eine Session außerhalb läuft: „Bleibt“, keine Wahl), `&lange-namen`; `#last` viele Ordner; `&lang=en`, `&host=darwin|linux`.

## Echt und erfunden

- Echt: `BrandLogo`, `RecentCard` für gewöhnliche Ordner, `ModalDialog`, `StartCardLabel`, `AppIcon`, die Texte `start` aus dem Katalog, Stile und Statusfarben.
- Entwurf: `Startseite.vue` (Kopf mit zweitem Knopf; die Liste kommt aus `daten.ts`, nicht aus dem falschen Transport), `SandboxCard.vue` (wird eine Form von `RecentCard.vue`), `SandboxQuitDialog.vue` (wird eine Erweiterung von `QuitQuestionDialog.vue`), `texte.ts` (wird der Katalog `sandbox` in `src/shared/i18n/de|en/`).
- Erfunden: Pfade, Namen, Zahlen. „Behalten …“ wählt keinen Ort, sondern schreibt einen erfundenen Zielpfad ins Protokoll.
- Was Minimap schreiben würde (`sandbox.create`, `sandbox.keep`, `sandbox.remove`, `app.quit` mit der Wahl je Sandbox), steht im Panel unter „Was geschrieben würde“.
- Nicht gezeigt: Ordnerumschalter und Statusleiste mit dem Chip (Ticket 03), das stille Löschen unveränderter Sandboxes (keine Oberfläche).
