# 189: `style-src 'unsafe-inline'` entfernen oder begründen

**What to build:** Messen, wer Inline-Stile braucht, und die Erlaubnis `'unsafe-inline'` in `style-src` durch Hashes, Nonces oder Klassen ersetzen; geht das nicht, steht der Grund im Ticket und am CSP.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 6.9, Größe M, Modell `opus`.

## Entwurf

Bezug: Entscheidung 15 im Gespräch nach Welle 5; [codebase-quality/88](../../codebase-quality/issues/88-v-html-pruefen.md) (heute schützt gegen eingeschleustes CSS nur das Maskieren); [technik/181](181-app-schema-statt-file.md) (CSP als Kopfzeile).

**Heute** (auf `4a1d3d96`): `'unsafe-inline'` steht zweimal: in der Kopfzeile der Antwort von `app://` (`src/main/adapters/electron/app-protocol.ts:30`) und im `<meta>` von `src/renderer/index.html:7`. Mögliche Nutzer von Inline-Stilen: Vue-Bindungen `:style` (32 Stellen in `.vue` unter `src/renderer/src`), xterm.js (`@xterm/xterm` 6.0.0 mit `addon-webgl`), Shiki 4.6.1 (Farben im Code als `style`), Pele 1.13.0 (Diagramme in der Vorschau). Wichtig für die Messung: `'unsafe-inline'` deckt `<style>`-Elemente und `style`-Attribute; Stile, die über CSSOM gesetzt werden (`el.style.x = …`, so setzt Vue `:style`), fallen nicht darunter.

**Was:**
- Messen: die App mit `style-src 'self'` ohne `'unsafe-inline'` bauen und Verstöße zählen (Konsole bzw. `securitypolicyviolation`), je Quelle: Vue, xterm.js, Shiki, Pele, eigene `<style>` aus Vite. Ergebnis als Tabelle im Ticket.
- Je Quelle ersetzen, wo möglich: Hashes für feste `<style>`-Blöcke, Nonces über `app://`, Klassen statt Attribut-Stilen.
- Bleibt eine Quelle, die nur mit `'unsafe-inline'` geht, bleibt die Erlaubnis; der Grund steht als Kommentar an beiden CSP-Stellen.
- Braucht das Paket eine neue Abhängigkeit, läuft es allein (Regel der Welle).

## Abnahmekriterien

- [ ] Die Messung je Quelle steht im Ticket (Verstöße ohne `'unsafe-inline'`, mit Stand und System).
- [ ] Entweder ist `'unsafe-inline'` aus beiden CSP-Stellen entfernt, und die E2E-Stufe `fake` ist grün (Terminal, Vorschau mit Code und Diagramm; der Agent prüft einzelne Fälle, die ganze Stufe läuft der Koordinator am Ende der Welle); oder es bleibt mit einem Kommentar an beiden Stellen, der die Quelle nennt, die es braucht.

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
