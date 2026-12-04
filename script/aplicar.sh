#!/usr/bin/env bash
# Trae OpenCode en la versión pedida y le aplica los parches de SOLUCODE.
# Uso: script/aplicar.sh <versión de OpenCode, sin v> <carpeta de destino>
#
# Aplica parches/*.patch en el orden de parches/serie, con git apply estricto: lo
# que se compila es exactamente lo revisado. Si un parche no calza, falla y dice
# cuál. Para adaptar la serie a una versión nueva están script/impacto.sh, que
# dice qué parches piden mano, y script/serie.sh, que los pasa a commits.
#
# Solo el primero, solucode.patch, tiene respaldo: si OpenCode movió esas líneas
# se prueba parches/marca.py, que hace los mismos cambios buscando los textos.
set -euo pipefail

version="${1:?falta la versión de OpenCode}"
destino="${2:?falta la carpeta de destino}"
raiz="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck source=script/comun.sh
source "$raiz/script/comun.sh"

comprobar_serie
parches="$(cd "$(carpeta_parches)" && pwd)"
if [ -e "$destino" ]; then
  echo "El destino ya existe: $destino. Usa una carpeta nueva para no borrar trabajo." >&2
  exit 1
fi
git clone -q --depth 1 --branch "v$version" "$origen_opencode" "$destino"
cd "$destino"

errores="$(mktemp)"
trap 'rm -f "$errores"' EXIT
for nombre in $(leer_serie); do
  parche="$parches/$nombre.patch"
  if git apply --check "$parche" 2>"$errores"; then
    git apply "$parche"
    echo "aplicado: $nombre"
  elif [ "$nombre" = solucode ]; then
    echo "parches/solucode.patch no aplica sobre OpenCode $version; pruebo parches/marca.py"
    python3 "$parches/marca.py" .
  else
    echo "parches/$nombre.patch no aplica sobre OpenCode $version:" >&2
    sed 's/^/  /' "$errores" >&2
    echo "Los parches posteriores no se probaron. script/impacto.sh <versión de VERSION> $version dice cuáles" >&2
    echo "piden mano, y el README explica cómo adaptarlos («Pasar a una versión nueva de OpenCode»)." >&2
    exit 1
  fi
done
git --no-pager diff --stat
