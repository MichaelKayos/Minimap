# 122: `settings.list`, `describe`, `get`, `set` und `watch` im Katalog

**What to build:** Fünf Operationen, mit denen Fenster, CLI und MCP Einstellungen lesen, ändern und beobachten.

**Type:** task

**Blocked by:** 120, 133, agenten-zugriff/38, agenten-zugriff/44

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 82, 88, 130, 132

**Anforderungen:** A4, A11, A14, A23

## Abnahmekriterien

- [ ] `settings.list` und `settings.describe` antworten ab Stufe `see` mit Definitionen; `settings.get` mit Werten, für ein Geheimnis nur „gesetzt“ oder „nicht gesetzt“. Den Wert einer Einstellung, die Rechte trägt, bekommt nur `owner`, jeder andere einen geschlossenen Grund (E130).
  - Prüfung: critical · Test je Fall und je Art von Aufrufer · manual
- [ ] `settings.set` nimmt das Tor für Geltung `folder` mit `control` im Ordner an, für Geltung `app` und alles mit Merkmal nur von `owner`.
  - Prüfung: critical · Test je Art von Aufrufer und Geltung · manual
- [ ] `settings.watch` ist ein Strom mit einem Element je Änderung.
  - Prüfung: standard · Test mit zwei Änderungen · manual
- [ ] Ohne Fenster: `minimap settings get <Schlüssel>` liest einen Wert des Kerns.
  - Prüfung: standard · E2E gegen `minimap serve`; Wert für das Ziel „Einstellungen über die CLI“ im Plan · manual

## Comments
