# Eine Aktivität einer Kern-Erweiterung im Studio anzeigen

Eine Erweiterung kennt ihre Ressourcen. Der Host kennt ihre Identität und Lebensdauer. Die Studio-Ansicht liest die Bilanz über den vorhandenen Projektzugang. Dies ist eine interne Schnittstelle für Haupt-Teile im Kern. Sie erteilt weder Entdeckungsrechte noch Zugriff auf andere Erweiterungen.

## Einbau

1. Im Haupt-Teil den gebundenen Zugang `context.observeActivity` an die Stelle geben, an der die Ressource beginnt. Den aktuellen Ordner aus dem geprüften Kontext der Anmeldung nehmen. Eine Meldung darf den Ordner nicht selbst wählen.
2. An der echten Anmeldung genau einen Eintrag anlegen. Die kurze technische Kennung besteht aus Kleinbuchstaben, Ziffern und Bindestrichen und beginnt mit einem Buchstaben. Der Host ergänzt die Plugin-ID. Die Angabe `interval` beschreibt das Grundintervall in Millisekunden. Für die Beobachtung einer bestehenden Quelle keinen weiteren Timer starten.
3. Pro ausgelieferter Meldung einmal `notify()` aufrufen. Beim Ende der Quelle auch `dispose()` aufrufen. Die Registrierung wird dabei aus dem Scope gelöst. Abschalten beendet alle verbleibenden Registrierungen. Die Freigabe der beobachteten Ressource selbst bleibt beim Eigentümer.
4. Über einen Test mit zwei Umgebungen die Trennung prüfen. Ein erneuter Start muss eine neue Kennung ergeben. Nach dem Abbau dürfen verspätete Meldungen den Zähler nicht weiter erhöhen.

```ts
const entry = context.observeActivity?.(environment, { kind: 'observers', name: 'attention' })
const watch = observe(() => {
  entry?.notify()
  update()
})
return {
  dispose() {
    entry?.dispose()
    watch.dispose()
  }
}
```

Der [Host](../../src/main/ipc/plugins/scoped-activity.ts) prüft den [Vertrag](../../src/shared/registration.ts). Er akzeptiert die Arten `observers`, `subscriptions`, `polling` und `timers`. Keine Dateipfade, Sitzungsnamen, Meldungstexte oder Zusatzfelder übergeben. Die Kennung ist eine technische Quellenkennung. Zusätzliche Bedienhinweise gehören in beide Sprachkataloge.

## Gemessene Änderungskosten

| Verbraucher | Produktdateien | Test |
| --- | --- | --- |
| [Inbox](../../src/main/ipc/plugins/inbox/index.ts) | Eine Datei für Anmeldung, Meldung und Abbau bei `attention` | [Inbox-Test](../../tests/unit/main/ipc/plugins/inbox.test.ts) |
| [Canvas](../../src/main/ipc/plugins/canvas/index.ts) | Drei Dateien. Der Einstieg reicht den Zugang an [den bestehenden Poller](../../src/main/ipc/plugins/canvas/watch.ts) und an [den der Whiteboard-Bibliothek](../../src/main/ipc/plugins/canvas/library/watch.ts) weiter. Gemeldet werden ausgelieferte Dokumentstände, von der Bibliothek nur die von Projektboards. | [Canvas-Test](../../tests/unit/main/ipc/plugins/canvas/watch.test.ts), [Bibliothek-Test](../../tests/unit/main/ipc/plugins/canvas/library/watch.test.ts) |

Gezählt sind die jeweiligen Änderungen gegenüber dem gemeinsamen Vertrag. Die einmalige Infrastruktur umfasst den Host-Scope, die Übergabe aus dem Zusammenbau, den validierten Inventareintrag und die generische Darstellung. Für beide Verbraucher zusammen gibt es null zusätzliche zentrale Zuordnungen ihrer Namen, IPC-Kanäle oder Plugin-spezifische Zweige im Renderer. Eine neue Art oder eine andere Sichtbarkeitsregel verlangt erneut eine Vertragsprüfung.

Der [Schaltertest](../../tests/unit/main/ipc/plugins/core-context.test.ts) verfolgt ein Ereignis bis in den Scope. [Gegenproben](../../tests/unit/main/ipc/plugins/scoped-activity.test.ts) prüfen fremde Besitzer, Pfade, doppelte Abmeldung und verspätete Meldungen. Bei der Übertragung auf fremde Pakete fehlen noch ein öffentlicher Vertrag, Budgets und die entsprechende Rechteprüfung.
