# Fälle der Minimap-Agenten

`shipped-agent.json`: der mitgelieferte Agent (`src/shared/agents/shipped.ts`) Takt für Takt. Je Fall eine Folge von Schritten: `input` ist das Ereignis (`AgentInput`), `effects` sind die erwarteten Wirkungen in ihrer Reihenfolge (Teilvergleich je Eintrag, Anzahl genau), `status` ist der Status danach, `fault` sein Grund. Gelesen von `tests/unit/shared/agents/tick.test.ts`; `z7` und `z9` im Namen verweisen auf die Zusatzprüfungen aus Spike 70.
