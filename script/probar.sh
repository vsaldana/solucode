#!/usr/bin/env bash
# Se ejecuta dentro de upstream, después de instalar las dependencias.
#
# Corre todos los grupos aunque uno falle, y al final dice cuáles fallaron: una corrida muestra todo lo que
# hay que arreglar. Hasta el 04-12-2026 se detenía en la primera falla, y al pasar a OpenCode 2.4.4 la primera
# ronda del CI dejó sin correr nueve grupos en Linux.
set -euo pipefail

fallas=()
paso() {
  local nombre="$1"
  shift
  echo
  echo "== $nombre"
  if "$@"; then
    return 0
  fi
  echo "== FALLÓ: $nombre"
  fallas+=("$nombre")
}
en() {
  local paquete="$1"
  shift
  (cd "packages/$paquete" && "$@")
}

# El cliente generado es de lo que dependen los demás: si no se regenera, no hay nada que probar.
(cd packages/client && bun run generate)

paso "core: sugerencias, marca, permisos, configuración, skills y búsquedas" en core bun run script/test.ts \
  test/generate.test.ts test/solucode-mark.test.ts test/agent.test.ts test/permission.test.ts \
  test/config/config.test.ts test/config/agent.test.ts test/config/discovery.test.ts \
  test/config/solucode-repo-skills.test.ts test/session-system-prompt.test.ts test/plugin/optimize.test.ts \
  test/shell-search.test.ts
# El tope de 120 segundos, la búsqueda que se detiene, el plazo en segundos, las de OpenCode del paso al fondo y las del
# lector de comandos, que el clasificador de búsquedas toca. Solo en Linux: en Windows este guion corre con bash, las
# pruebas de la herramienta arman comandos de PowerShell y las del lector comparan contra un bash real.
if [ "$(uname -s)" = Linux ]; then
  paso "core: lector de comandos (solo Linux)" en core bun run script/test.ts test/shell-scan
  paso "core: herramienta de comandos (solo Linux)" en core bun run script/test.ts test/tool-shell.test.ts -t "caps a longer foreground timeout|caps only the foreground timeout|treats a foreground timeout of zero|stops a direct search|stops a search run with background|keeps a search's timeout when the user moves it|reads a direct call's timeout|keeps a direct search's deadline|moves a foreground timeout to the background|eventual failure|still cancels a timeout-promoted shell|records which call waits on a daemon command|returns the shell id and PID for a background command|updates and clears a running shell timeout|backgrounds a foreground command when the session is signaled"
fi
# Modelo Liviano y caché por orden. No arman comandos de PowerShell, así que corren también en Windows.
paso "core: Modelo Liviano, caché por orden y bloque de entorno" en core bun run script/test.ts \
  test/solucode-liviano.test.ts test/solucode-cache.test.ts test/instructions/builtins.test.ts
paso "core: nombres de los modelos desde el router" en core bun run script/test.ts test/solucode-model-names.test.ts
paso "core: requireSignature" en core bun run script/test.ts test/config/provider.test.ts -t "requireSignature"
paso "core: instrucciones al cambiar de agente" en core bun run script/test.ts test/session-runner.test.ts -t "selected-agent skill instructions after an agent switch|keeps the sampled agent when selection changes during observation"
paso "ai: puntos de caché" en ai bun test test/cache-policy.test.ts
paso "tui" en tui bun test --timeout 30000 --only-failures
paso "protocol: identificadores" en protocol bun test test/experimental-identifiers.test.ts
paso "cli: actualizador, servicio y versión web cerrada" en cli bun test --timeout 30000 \
  test/solucode-updater.test.ts test/solucode-service.test.ts test/retained-image.test.ts \
  test/server-connection.test.ts test/solucode-web.test.ts
# ai y schema los tocan liviano.patch y cache.patch.
for paquete in ai schema core server protocol client tui cli; do
  paso "tipos: $paquete" en "$paquete" bun run typecheck:tsc
done

echo
if [ "${#fallas[@]}" -gt 0 ]; then
  echo "Grupos que fallaron (${#fallas[@]}):"
  for nombre in "${fallas[@]}"; do
    echo "  - $nombre"
    [ -z "${GITHUB_ACTIONS:-}" ] || echo "::error::falló: $nombre"
  done
  exit 1
fi
echo "Pasaron todos los grupos."
