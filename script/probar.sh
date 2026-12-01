#!/usr/bin/env bash
# Se ejecuta dentro de upstream, después de instalar las dependencias.
set -euo pipefail
raiz="$(cd "$(dirname "$0")/.." && pwd)"
# El tema solucode sale del generador y cumple el contraste: no se edita a mano dentro del parche.
tema="$(mktemp)"
node "$raiz/script/tema.mjs" "$tema" >/dev/null
diff --strip-trailing-cr "$tema" packages/tui/src/theme/assets/v2/solucode.json
rm -f "$tema"
(cd packages/client && bun run generate)
(cd packages/core && bun run script/test.ts test/generate.test.ts)
(cd packages/tui && bun test --timeout 30000 --only-failures)
(cd packages/protocol && bun test test/experimental-identifiers.test.ts)
(cd packages/cli && bun test --timeout 30000 test/solucode-updater.test.ts test/solucode-service.test.ts test/retained-image.test.ts test/server-connection.test.ts)
for paquete in core server protocol client tui cli; do
  (cd "packages/$paquete" && bun run typecheck:tsc)
done
