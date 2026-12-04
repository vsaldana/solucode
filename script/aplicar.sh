#!/usr/bin/env bash
# Trae OpenCode en la versión pedida y le aplica la marca SOLUCODE.
# Uso: script/aplicar.sh <versión de OpenCode, sin v> <carpeta de destino>
#
# Primero prueba parches/solucode.patch, que es el cambio revisado. Si no
# aplica (OpenCode movió esas líneas), prueba parches/marca.py, que busca los
# mismos textos por contenido. Si tampoco, falla: hay que revisar a mano.
set -euo pipefail

version="${1:?falta la versión de OpenCode}"
destino="${2:?falta la carpeta de destino}"
raiz="$(cd "$(dirname "$0")/.." && pwd)"

if [ -e "$destino" ]; then
  echo "El destino ya existe: $destino. Usa una carpeta nueva para no borrar trabajo." >&2
  exit 1
fi
git clone -q --depth 1 --branch "v$version" https://github.com/anomalyco/opencode.git "$destino"
cd "$destino"

if git apply --check "$raiz/parches/solucode.patch" 2>/dev/null; then
  git apply "$raiz/parches/solucode.patch"
  echo "marca aplicada con parches/solucode.patch"
else
  echo "parches/solucode.patch no aplica sobre OpenCode $version; pruebo parches/marca.py"
  python3 "$raiz/parches/marca.py" .
fi
git apply --check "$raiz/parches/sugerencias.patch"
git apply "$raiz/parches/sugerencias.patch"
echo "sugerencias aplicadas con parches/sugerencias.patch"
git apply --check "$raiz/parches/autoactualizacion.patch"
git apply "$raiz/parches/autoactualizacion.patch"
echo "autoactualización aplicada con parches/autoactualizacion.patch"
git apply --check "$raiz/parches/sigma.patch"
git apply "$raiz/parches/sigma.patch"
echo "sigma aplicado con parches/sigma.patch"
git apply --check "$raiz/parches/actividad.patch"
git apply "$raiz/parches/actividad.patch"
echo "actividad visible aplicada con parches/actividad.patch"
git apply --check "$raiz/parches/carpeta-personal.patch"
git apply "$raiz/parches/carpeta-personal.patch"
echo "aviso de carpeta personal aplicado con parches/carpeta-personal.patch"
git apply --check "$raiz/parches/actualizacion-obligatoria.patch"
git apply "$raiz/parches/actualizacion-obligatoria.patch"
echo "actualización obligatoria aplicada con parches/actualizacion-obligatoria.patch"
git apply --check "$raiz/parches/saludo.patch"
git apply "$raiz/parches/saludo.patch"
echo "saludo aplicado con parches/saludo.patch"
git apply --check "$raiz/parches/actualizacion-reintento.patch"
git apply "$raiz/parches/actualizacion-reintento.patch"
echo "reintento de la actualización aplicado con parches/actualizacion-reintento.patch"
git apply --check "$raiz/parches/solo-terminal.patch"
git apply "$raiz/parches/solo-terminal.patch"
echo "solo la terminal, aplicado con parches/solo-terminal.patch"
git apply --check "$raiz/parches/renovar-servicio.patch"
git apply "$raiz/parches/renovar-servicio.patch"
echo "renovación del servicio aplicada con parches/renovar-servicio.patch"
git apply --check "$raiz/parches/permisos-y-skills.patch"
git apply "$raiz/parches/permisos-y-skills.patch"
echo "permisos que preguntan, /yolo y skills del repo, aplicados con parches/permisos-y-skills.patch"
git apply --check "$raiz/parches/texto-fijo.patch"
git apply "$raiz/parches/texto-fijo.patch"
echo "lectura estable aplicada con parches/texto-fijo.patch"
git apply --check "$raiz/parches/consejos.patch"
git apply "$raiz/parches/consejos.patch"
echo "consejos del panel lateral aplicados con parches/consejos.patch"
git apply --check "$raiz/parches/busquedas.patch"
git apply "$raiz/parches/busquedas.patch"
echo "búsquedas acotadas y tope de 120 segundos aplicados con parches/busquedas.patch"
git apply --check "$raiz/parches/liviano.patch"
git apply "$raiz/parches/liviano.patch"
echo "Modelo Liviano aplicado con parches/liviano.patch"
git apply --check "$raiz/parches/cache.patch"
git apply "$raiz/parches/cache.patch"
echo "caché por orden aplicada con parches/cache.patch"
git apply --check "$raiz/parches/cupo.patch"
git apply "$raiz/parches/cupo.patch"
echo "cupo diario de Claude aplicado con parches/cupo.patch"
git apply --check "$raiz/parches/sin-basado-en.patch"
git apply "$raiz/parches/sin-basado-en.patch"
echo "marca sin la leyenda de OpenCode aplicada con parches/sin-basado-en.patch"
git --no-pager diff --stat
