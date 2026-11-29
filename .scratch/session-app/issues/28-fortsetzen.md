# 28: Fortsetzen

**What to build:** Eine beendete Session (Ort *nirgends*) lässt sich mit einem Knopf weiterführen und läuft dann in der App. [Spezifikation](../spec.md) Abschnitt 9.3 und 9.6.

**Blocked by:** 23 (Session im Vollbild bedienen), 27 (Leseansicht)

**Status:** ready-for-agent

- [ ] Knopf „Fortsetzen“ in der Leseansicht und in der Kopfzeile bei beendeten Sessions
- [ ] Die App wählt den Befehl selbst: `claude attach <id>` für eine im Hintergrund gestoppte Session, sonst `claude --resume <id>`
- [ ] Direkt vor dem Start prüft die App den Ort noch einmal; `--resume` nur, wenn die Session *nirgends* läuft
- [ ] Danach erscheint die Session im Vollbild, Ort *App*; die Kachel steht im Raster an der Stelle, die ihr Status vorgibt ([Spezifikation](../spec.md) Abschnitt 5.2)
- [ ] Keine Kopie mit `--fork-session`
