# 07: Linux als unterstütztes System entscheiden

**Früher:** `technik/37`

**What to build:** Festlegen, wie weit Minimap Linux unterstützt, wo und wie es ausgeliefert wird, und das in Spezifikation und ADR nachtragen.

**Type:** grilling

**Status:** ready-for-human — Luis entscheidet

## Herkunft

Linux kam mit PR #13 (`564b50c`, 6. Dezember 2026) ohne Spezifikation und ohne Ticket. Die [Spezifikation von Version 1](../../sessions/specs/session-app.md) sagt noch „Linux wird nicht verlangt“ (Abschnitt Plattform) und führt Linux unter „Nicht in v1“. Die README nennt Linux „experimentell“. Was das heißt, steht nirgends.

## Fragen

1. **Stufe:** experimentell (läuft, wird nicht bei jeder Änderung geprüft) oder gleichberechtigt mit macOS und Windows (jede Änderung, die Plattform-Code berührt, wird auch unter Linux geprüft)?
2. **Umgebung:** Welche Distribution gilt als Referenz (etwa Ubuntu LTS)? X11, Wayland oder beide? Nur x64 oder auch arm64?
3. **Auslieferung:** Reichen Ordner und AppImage aus `npm run build:linux`, oder kommt ein Paket wie `.deb` dazu? Wie kommt ein Starter in das Menü des Desktops?
4. **Abnahme:** Gehört Linux in die Abnahme jeder größeren Änderung, wie heute Windows und macOS?

## Abnahmekriterien

- [ ] Die Entscheidungen zu 1 bis 4 stehen unter „Comments“
- [ ] ADR 0010 hält Stufe, Referenz-Umgebung und Auslieferung fest
- [ ] `../../sessions/specs/session-app.md` (Plattform, „Nicht in v1“) und die README (Abschnitt zu den Systemen, deutsch und englisch) sagen dasselbe wie das ADR

## Comments
