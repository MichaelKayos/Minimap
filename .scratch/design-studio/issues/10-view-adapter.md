# 10: View-Adapter: WebContentsView, IPC und Lebenszyklus

**What to build:** Port `BrowserHost`, Electron-Adapter mit `WebContentsView` je Tab, typisierter Vertrag `browser.*` und Teardown an den Fensterbereich gebunden.

**Type:** task

**Blocked by:** 03, 09

**Status:** needs-triage

Bezug: [Spec](../spec.md), [Konzept](../specs/design-studio.md)

## Abnahmekriterien

- [ ] Laden, Zurück, Vorwärts, Reload, Abbruch, Schließen und Crash im nativen E2E geprüft.
- [ ] Gast ohne App-Preload, `sandbox`, eigene flüchtige Partition.
- [ ] Fremder Sender abgewiesen; Ergebnisse mit geschlossenen Gründen.
- [ ] Nach 20 Öffnen-/Schließen-Zyklen keine Gast-WebContents (Q-03).

## Comments
