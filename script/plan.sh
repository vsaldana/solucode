#!/usr/bin/env bash
# Decide qué compila esta corrida y qué publica. Escribe en $GITHUB_OUTPUT:
#   compilar  true o false
#   version   la versión de OpenCode (sin v)
#   tag       el tag del release (vacío si no se publica)
#   publicar  release, prerelease o nada
#   modo      tag, manual o semanal
#   actual    la versión de OpenCode de VERSION (solo en la revisión semanal, para el informe de impacto)
#   ensayo    true si es un ensayo de la revisión semanal: hace todo menos publicar y abrir issues
set -euo pipefail

salida() { echo "$1=$2" >> "$GITHUB_OUTPUT"; echo "$1=$2"; }

# La versión estable más alta de OpenCode, sin v. No es releases/latest: OpenCode publica arreglos de ramas viejas,
# y el 30-11-2026 releases/latest devolvió v1.19.6 estando en 2.4.x (issue #9).
ultima_de_opencode() {
  local ultima
  ultima="$(gh api 'repos/anomalyco/opencode/releases?per_page=100' \
    -q '.[] | select(.draft | not) | select(.prerelease | not) | .tag_name' \
    | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | sort -V | tail -1)"
  if [ -z "$ultima" ]; then
    echo "no encontré ninguna versión estable de OpenCode" >&2
    return 1
  fi
  echo "${ultima#v}"
}

case "$GITHUB_EVENT_NAME" in
  push)
    # v2.4.2-solucode.1 -> 2.4.2
    tag="$GITHUB_REF_NAME"
    version="${tag#v}"
    version="${version%%-solucode.*}"
    # El tag decide qué OpenCode se compila, y VERSION, sobre cuál se probaron los parches. Si no coinciden se
    # publicaría algo que nadie probó, con una versión que el actualizador ya no deja bajar.
    en_version="$(tr -d '[:space:]' < VERSION)"
    en_revision="$(tr -d '[:space:]' < REVISION)"
    if [ "$tag" != "v$en_version-solucode.$en_revision" ]; then
      echo "El tag $tag no corresponde a este commit: VERSION dice $en_version y REVISION dice $en_revision," >&2
      echo "así que el tag tendría que ser v$en_version-solucode.$en_revision. Corrige los archivos o el tag." >&2
      exit 1
    fi
    salida modo tag
    salida compilar true
    salida version "$version"
    salida solucode "${tag#v}"
    salida tag "$tag"
    salida publicar release
    ;;
  workflow_dispatch)
    version="${ENTRADA_VERSION:-}"
    if [ "${ENTRADA_ENSAYO:-false}" = true ]; then
      # Ensayo de la revisión semanal: los mismos pasos (informe, compilación, prueba de humo, notas) contra la
      # última versión de OpenCode o la que se pida, aunque no sea nueva. No publica ni abre issues.
      [ -n "$version" ] || version="$(ultima_de_opencode)"
      salida modo semanal
      salida ensayo true
      salida actual "$(tr -d '[:space:]' < VERSION)"
      salida compilar true
      salida version "${version#v}"
      salida solucode "${version#v}-solucode.0"
      salida tag ""
      salida publicar nada
      exit 0
    fi
    [ -n "$version" ] || version="$(tr -d '[:space:]' < VERSION)"
    salida modo manual
    salida compilar true
    salida version "${version#v}"
    salida solucode "${version#v}-solucode.$(tr -d '[:space:]' < REVISION)"
    salida tag ""
    salida publicar nada
    ;;
  schedule)
    actual="$(tr -d '[:space:]' < VERSION)"
    ultima="$(ultima_de_opencode)"
    salida modo semanal
    salida actual "$actual"
    salida version "$ultima"
    # La prueba automática es la revisión 0. La .1 queda para el release de verdad, que sale de un commit con
    # VERSION ya subida: con el mismo número, el tag del prerelease chocaba con el del release, y dos
    # ejecutables distintos decían la misma versión. Quien probó la .0 pasa sola a la .1.
    salida solucode "$ultima-solucode.0"
    if [ "$(printf '%s\n%s\n' "$ultima" "$actual" | sort -V | tail -1)" = "$actual" ]; then
      echo "OpenCode $ultima no es más nueva que la versión de SOLUCODE ($actual): no hay nada nuevo"
      salida compilar false
      exit 0
    fi
    tag="v$ultima-solucode.0"
    if gh release view "$tag" >/dev/null 2>&1; then
      echo "ya existe el prerelease $tag"
      salida compilar false
      exit 0
    fi
    if [ -n "$(gh issue list --state open --search "\"OpenCode $ultima\" in:title" --json number -q '.[].number')" ]; then
      echo "ya hay un issue abierto por OpenCode $ultima"
      salida compilar false
      exit 0
    fi
    salida compilar true
    salida tag "$tag"
    salida publicar prerelease
    ;;
  *)
    echo "evento no esperado: $GITHUB_EVENT_NAME" >&2
    exit 1
    ;;
esac
