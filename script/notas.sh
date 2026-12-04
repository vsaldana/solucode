#!/usr/bin/env bash
# Los textos que publica compilar.yml, por la salida estándar. Están aquí, y no en el workflow, para poder leerlos
# y probarlos sin publicar nada.
#
#   notas.sh release <tag>
#   notas.sh prerelease <tag> <versión de OpenCode> [informe.md]
#   notas.sh issue <versión de OpenCode> <dirección de la corrida> [informe.md]
set -euo pipefail

instalar="Se instala con: irm https://router.conversus.digital/instalar.ps1 | iex"

case "${1:-}" in
  release)
    [ $# -eq 2 ] || { echo "uso: notas.sh release <tag>" >&2; exit 2; }
    echo "SOLUCODE $2. $instalar"
    ;;
  prerelease)
    [ $# -ge 3 ] || { echo "uso: notas.sh prerelease <tag> <versión de OpenCode> [informe.md]" >&2; exit 2; }
    echo "SOLUCODE $2. $instalar. Prerelease automático, de prueba: los parches aplican sobre OpenCode $3, compila y pasó la prueba de humo en Windows."
    echo "El instalador no lo usa. El release de verdad es v$3-solucode.1, de un commit con VERSION en $3."
    echo
    if [ -n "${4:-}" ] && [ -s "$4" ]; then
      cat "$4"
    else
      echo "No hay informe de impacto. Lo da script/impacto.sh <VERSION> $3."
    fi
    ;;
  issue)
    [ $# -ge 3 ] || { echo "uso: notas.sh issue <versión de OpenCode> <dirección de la corrida> [informe.md]" >&2; exit 2; }
    echo "La revisión semanal no pudo dejar SOLUCODE sobre OpenCode $2: falló al aplicar los parches, al compilar o en la prueba de humo de Windows."
    echo "Corrida: $3."
    echo "Cómo seguir: README, «Pasar a una versión nueva de OpenCode»."
    echo
    if [ -n "${4:-}" ] && [ -s "$4" ]; then
      cat "$4"
    else
      echo "No hay informe de impacto: la corrida falló antes de armarlo. Lo da script/impacto.sh <VERSION> $2."
    fi
    ;;
  *)
    echo "uso: notas.sh release|prerelease|issue ..." >&2
    exit 2
    ;;
esac
