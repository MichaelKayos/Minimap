// Die Client-Tokens fremder Clients für den Treiber (`host.clientTokens`, agenten-zugriff/15): Der E2E-Einstieg legt
// sie unter `globalThis.__minimapClientTokens` ab (`AppParts.exposeClientTokens`). `main` ist der Aufruf im
// Hauptprozess aus `driver.mjs`.
export function clientTokensDriver(main) {
  return {
    create: (name, environment) =>
      main((_electron, { name, environment }) => globalThis.__minimapClientTokens.create(name, environment), {
        name,
        environment
      }),
    revoke: (clientId) => main((_electron, clientId) => globalThis.__minimapClientTokens.revoke(clientId), clientId)
  }
}
