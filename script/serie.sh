#!/usr/bin/env bash
# La serie de parches como commits, para adaptarla a una versión nueva de OpenCode.
#
#   script/serie.sh importar <versión> <carpeta>
#       Trae OpenCode en esa versión a una carpeta nueva y deja cada parche de parches/serie como un commit, en
#       la rama solucode-<versión>. El asunto de cada commit es el nombre de su archivo: cupo.patch.
#
#   script/serie.sh rebasar <versión nueva> <carpeta>
#       Trae la versión nueva y rebasa la serie sobre ella, en la rama solucode-<versión nueva>. Git mezcla con
#       tres vías y se detiene solo donde OpenCode cambió lo mismo que un parche, con los dos lados y el
#       original a la vista. Se resuelve, git add, git rebase --continue.
#
#   script/serie.sh exportar <carpeta>
#       Vuelve a escribir parches/*.patch y parches/serie desde los commits y comprueba que, aplicados en
#       orden sobre OpenCode, dan el mismo árbol que la rama.
#
# Un arreglo a un parche es un commit «fixup! cupo.patch», que se junta con el suyo:
#   GIT_SEQUENCE_EDITOR=true git rebase -i --autosquash <tag de OpenCode>
# Un parche nuevo es un commit nuevo con asunto <nombre>.patch. Los commits son locales: no se suben.
set -euo pipefail

raiz="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck source=script/comun.sh
source "$raiz/script/comun.sh"

morir() {
  echo "$*" >&2
  exit 1
}

# El tag de OpenCode sobre el que está la serie.
base_de() {
  git describe --tags --abbrev=0 --match 'v[0-9]*' HEAD 2>/dev/null ||
    morir "No encuentro el tag de OpenCode bajo esta rama. ¿La carpeta viene de «serie.sh importar»?"
}

limpio() {
  [ -z "$(git status --porcelain)" ] ||
    morir "Hay cambios sin confirmar. Van en un commit «fixup! <parche>.patch» o en un parche nuevo."
  [ ! -d "$(git rev-parse --git-path rebase-merge)" ] && [ ! -d "$(git rev-parse --git-path rebase-apply)" ] ||
    morir "Hay un rebase a medias: termínalo con git rebase --continue o déjalo con git rebase --abort."
}

traer() {
  git fetch -q --depth 1 origin "refs/tags/v$1:refs/tags/v$1" ||
    morir "No pude traer OpenCode v$1 desde $origen_opencode"
}

importar() {
  local version="${1:?falta la versión de OpenCode}" carpeta="${2:?falta la carpeta de destino}"
  local parches nombre
  comprobar_serie
  [ ! -e "$carpeta" ] || morir "El destino ya existe: $carpeta. Usa una carpeta nueva para no borrar trabajo."
  parches="$(cd "$(carpeta_parches)" && pwd)"
  git init -q "$carpeta"
  cd "$carpeta"
  git remote add origin "$origen_opencode"
  # La serie es local: un push por descuido a OpenCode no sale.
  git remote set-url --push origin "no-se-sube://la-serie-de-solucode-es-local"
  git config core.autocrlf false
  git config core.longpaths true
  git config rerere.enabled true
  git config merge.conflictStyle zdiff3
  git config commit.gpgsign false
  git config user.name "serie de SOLUCODE"
  git config user.email "serie@solucode.invalid"
  traer "$version"
  git checkout -q -b "solucode-$version" "v$version"
  for nombre in $(leer_serie); do
    if git apply --index "$parches/$nombre.patch" 2>/dev/null; then
      :
    elif [ "$nombre" = solucode ]; then
      echo "parches/solucode.patch no aplica sobre OpenCode $version; pruebo parches/marca.py"
      python3 "$parches/marca.py" . && git add -A
    else
      git apply --index "$parches/$nombre.patch" || true
      morir "parches/$nombre.patch no aplica sobre OpenCode $version. Importa la serie sobre la versión de" \
        "VERSION y pásala con «serie.sh rebasar $version»."
    fi
    git commit -q --no-verify -m "$nombre.patch"
  done
  echo "Serie importada en $carpeta, rama solucode-$version: $(leer_serie | wc -l | tr -d ' ') commits sobre v$version."
}

rebasar() {
  local nueva="${1:?falta la versión nueva de OpenCode}" carpeta="${2:?falta la carpeta de la serie}"
  local base
  cd "$carpeta"
  limpio
  base="$(base_de)"
  [ "$base" != "v$nueva" ] || morir "La serie ya está sobre OpenCode $nueva."
  traer "$nueva"
  git checkout -q -b "solucode-$nueva"
  echo "Rebaso $(git rev-list --count "$base..HEAD") commits de $base a v$nueva."
  if git rebase --onto "v$nueva" "$base"; then
    echo "La serie quedó sobre OpenCode $nueva sin conflictos. Falta probarla y exportarla."
  else
    cat >&2 <<EOF

El rebase se detuvo en un conflicto. En $carpeta:
  1. git status dice qué archivos. Cada conflicto muestra tu lado, el original y el de OpenCode $nueva.
  2. Resuelve, git add <archivo>, git rebase --continue. Se repite por cada parche que choque.
  3. Para dejarlo como estaba: git rebase --abort && git checkout solucode-${base#v} && git branch -D solucode-$nueva
Lo ya resuelto se recuerda (rerere): si se aborta y se repite, vuelve solo.
Al terminar: bash script/serie.sh exportar $carpeta
EOF
    exit 2
  fi
}

exportar() {
  local carpeta="${1:?falta la carpeta de la serie}"
  local base parches commit asunto nombre arbol viejo
  local -a commits nombres
  parches="$(cd "$(carpeta_parches)" && pwd)"
  cd "$carpeta"
  limpio
  base="$(base_de)"
  mapfile -t commits < <(git rev-list --reverse "$base..HEAD")
  [ "${#commits[@]}" -gt 0 ] || morir "No hay commits sobre $base."
  tmp="$(mktemp -d)" # global: la limpieza corre al salir, fuera de esta función
  trap 'rm -rf "$tmp"' EXIT
  nombres=()
  for commit in "${commits[@]}"; do
    asunto="$(git log -1 --format=%s "$commit")"
    case "$asunto" in
      "fixup! "* | "squash! "* | "amend! "*)
        morir "Queda «$asunto» sin juntar: GIT_SEQUENCE_EDITOR=true git rebase -i --autosquash $base" ;;
    esac
    [[ "$asunto" =~ ^[a-z0-9][a-z0-9-]*\.patch$ ]] ||
      morir "El commit ${commit:0:10} se llama «$asunto»: el asunto es el nombre del parche, como cupo.patch."
    nombre="${asunto%.patch}"
    [[ " ${nombres[*]:-} " != *" $nombre "* ]] || morir "Hay dos commits con el asunto $asunto: júntalos."
    nombres+=("$nombre")
    # El mismo formato de los parches que ya están: git diff con el índice abreviado a 7.
    git -c diff.noprefix=false -c diff.mnemonicPrefix=false diff --no-color --no-ext-diff --no-textconv \
      --abbrev=7 "$commit^" "$commit" > "$tmp/$nombre.patch"
    if grep -q -E '^Binary files .* differ$' "$tmp/$nombre.patch"; then
      git diff --no-color --no-ext-diff --no-textconv --binary "$commit^" "$commit" > "$tmp/$nombre.patch"
    fi
    [ -s "$tmp/$nombre.patch" ] || morir "El commit $asunto no cambia nada."
  done

  # Ida y vuelta: los parches, en orden sobre OpenCode, tienen que dar el árbol de la rama.
  export GIT_INDEX_FILE="$tmp/indice"
  git read-tree "$base"
  for nombre in "${nombres[@]}"; do
    git apply --cached "$tmp/$nombre.patch" || morir "El parche exportado $nombre.patch no aplica: no escribí nada."
  done
  arbol="$(git write-tree)"
  unset GIT_INDEX_FILE
  [ "$arbol" = "$(git rev-parse 'HEAD^{tree}')" ] ||
    morir "Los parches exportados no dan el árbol de la rama: no escribí nada."

  for viejo in "$parches"/*.patch; do
    nombre="$(basename "$viejo" .patch)"
    if [[ " ${nombres[*]} " != *" $nombre "* ]]; then
      echo "se quita parches/$nombre.patch: no hay commit con ese asunto"
      rm "$viejo"
    fi
  done
  {
    sed -n '/^#/p' "$parches/serie" 2>/dev/null || true
    printf '%s\n' "${nombres[@]}"
  } > "$tmp/serie"
  for nombre in "${nombres[@]}"; do
    cp "$tmp/$nombre.patch" "$parches/$nombre.patch"
  done
  cp "$tmp/serie" "$parches/serie"
  echo "Exportados ${#nombres[@]} parches sobre $base; aplicados en orden dan el árbol de la rama."
  # Con PARCHES apuntando fuera de un repo no hay estado que mostrar.
  git -C "$parches" status --short -- . 2>/dev/null || true
}

case "${1:-}" in
  importar) shift; importar "$@" ;;
  rebasar) shift; rebasar "$@" ;;
  exportar) shift; exportar "$@" ;;
  *) sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//' >&2; exit 1 ;;
esac
