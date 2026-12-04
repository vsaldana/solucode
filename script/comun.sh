#!/usr/bin/env bash
# Lo que comparten aplicar.sh, serie.sh e impacto.sh. Se carga con «source».

# De dónde se trae OpenCode. OPENCODE_ORIGEN acepta un clon local, para no bajar de nuevo.
origen_opencode="${OPENCODE_ORIGEN:-https://github.com/anomalyco/opencode.git}"

# Carpeta de los parches. PARCHES la cambia, para repetir un paso con los parches de otra versión.
carpeta_parches() {
  echo "${PARCHES:-$raiz/parches}"
}

# Los nombres de parches/serie, en orden, sin comentarios ni líneas vacías.
leer_serie() {
  sed -e 's/\r$//' -e 's/[[:space:]]*#.*$//' -e '/^[[:space:]]*$/d' "$(carpeta_parches)/serie"
}

# La serie y la carpeta tienen que decir lo mismo: un parche sin anotar no se aplicaría, y nadie lo notaría.
comprobar_serie() {
  local parches nombre falta=0
  parches="$(carpeta_parches)"
  if [ -n "$(leer_serie | sort | uniq -d)" ]; then
    echo "parches/serie repite: $(leer_serie | sort | uniq -d | tr '\n' ' ')" >&2
    falta=1
  fi
  for nombre in $(leer_serie); do
    if [ ! -f "$parches/$nombre.patch" ]; then
      echo "parches/serie nombra «$nombre», pero no existe parches/$nombre.patch" >&2
      falta=1
    fi
  done
  for nombre in "$parches"/*.patch; do
    nombre="$(basename "$nombre" .patch)"
    if ! leer_serie | grep -qxF "$nombre"; then
      echo "parches/$nombre.patch no está en parches/serie: no se aplicaría" >&2
      falta=1
    fi
  done
  return "$falta"
}
