#!/usr/bin/env bash
# Se ejecuta dentro de upstream, después de instalar las dependencias.
set -euo pipefail
(cd packages/client && bun run generate)
(cd packages/core && bun run script/test.ts test/generate.test.ts test/solucode-mark.test.ts test/agent.test.ts test/permission.test.ts test/config/config.test.ts test/config/agent.test.ts test/config/discovery.test.ts test/config/solucode-repo-skills.test.ts test/session-system-prompt.test.ts test/plugin/optimize.test.ts)
# El tope de 120 segundos. Solo en Linux: en Windows este guion corre con bash, y las pruebas de la herramienta
# arman comandos de PowerShell.
if [ "$(uname -s)" = Linux ]; then
  (cd packages/core && bun run script/test.ts test/tool-shell.test.ts -t "caps a longer foreground timeout|caps only the foreground timeout")
fi
(cd packages/tui && bun test --timeout 30000 --only-failures)
(cd packages/protocol && bun test test/experimental-identifiers.test.ts)
(cd packages/cli && bun test --timeout 30000 test/solucode-updater.test.ts test/solucode-service.test.ts test/retained-image.test.ts test/server-connection.test.ts test/solucode-web.test.ts)
for paquete in core server protocol client tui cli; do
  (cd "packages/$paquete" && bun run typecheck:tsc)
done
