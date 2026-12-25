# 52: Einstellungen der Erweiterungen im selben Format, geprüft im Kern

**What to build:** Das Manifest einer Erweiterung nennt seine Einstellungen im Format der Schicht, und der Kern prüft jeden Wert gegen das Manifest.

**Type:** task

**Blocked by:** app-rahmen/117, app-rahmen/118, app-rahmen/123

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 10, 82, 101, 134, 135

**Anforderungen:** A15

Zeilen der Einordnung (2 von 67): `extension-data/<id>/settings.json`, `.minimap/extension-settings/<id>.json`. Tabelle: [Einordnung der Profildateien](../../architecture/research/einordnung/d-profildateien.md).

## Abnahmekriterien

- [ ] `extension.json` nimmt die Definition der Schicht an; die vier bestehenden Arten (`boolean`, `number`, `string`, `choice`) bleiben gültig.
  - Prüfung: standard · Test mit einem alten und einem neuen Manifest · manual
- [ ] Der Hauptprozess weist einen Wert ab, der nicht zur Definition passt (`invalid`); heute prüft nur der Client.
  - Prüfung: critical · Test der Route mit einem ungültigen Wert · manual
- [ ] Eine Erweiterung liest und schreibt nur die Schlüssel ihres Namensraums `<plugin>.<schlüssel>`.
  - Prüfung: critical · Test: Zugriff auf einen fremden Schlüssel antwortet `not-allowed` · manual
- [ ] Die Ablagen bleiben, wo sie sind: `extension-data/<id>/settings.json` im Profil und `.minimap/extension-settings/<id>.json` im Projekt. Ein Wert mit dem Merkmal „lokal“ oder „trägt Rechte“ liegt im Profil je Ordner, nie im Projekt. Die generierten Typen von `packages/extension-api` sind nachgezogen.
  - Prüfung: critical · Test je Ablage; Regeltest der generierten Typen; `docs/erweiterungs-api.md` nachgezogen · manual
- [ ] Das Manifest kennt die Art `secret`: Der Wert liegt im Schlüsselbund, die Datei hält nur den Verweis (E134).
  - Prüfung: critical · Test mit einem Manifest unter `fixtures/`: kein Klartext in der Datei · manual

## Comments
