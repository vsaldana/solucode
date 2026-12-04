#!/usr/bin/env bash
# Informe de lo que cuesta pasar la serie de una versión de OpenCode a otra. No toca ningún árbol de trabajo
# ni cambia los parches: mezcla en memoria y cuenta.
#
# Uso: script/impacto.sh <versión actual> <versión nueva> [clon que ya tenga los dos tags]
#   Escribe Markdown en la salida estándar. Sin clon, trae las dos versiones a una carpeta temporal.
#
# Por cada parche dice si aplica tal cual (git apply estricto, lo que hace aplicar.sh), si se adapta solo con
# una mezcla de tres vías (lo que hará «serie.sh rebasar») o si choca, y en qué archivos. Después compara el
# inventario de superficie de las dos versiones de OpenCode. Termina con 0 aunque haya conflictos: informa.
set -euo pipefail

actual="${1:?falta la versión actual de OpenCode}"
nueva="${2:?falta la versión nueva de OpenCode}"
raiz="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck source=script/comun.sh
source "$raiz/script/comun.sh"
comprobar_serie
parches="$(cd "$(carpeta_parches)" && pwd)"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
if [ -n "${3:-}" ]; then
  repo="$(cd "$3" && pwd)"
else
  repo="$tmp/opencode"
  git init -q "$repo"
  git -C "$repo" remote add origin "$origen_opencode"
  for v in "$actual" "$nueva"; do
    git -C "$repo" fetch -q --depth 1 origin "refs/tags/v$v:refs/tags/v$v" >&2
  done
fi
cd "$repo"
for v in "$actual" "$nueva"; do
  git rev-parse -q --verify "v$v^{commit}" >/dev/null || { echo "El clon no tiene el tag v$v" >&2; exit 1; }
done

export GIT_INDEX_FILE="$tmp/indice"
export GIT_AUTHOR_NAME="impacto" GIT_AUTHOR_EMAIL="impacto@solucode.invalid"
export GIT_COMMITTER_NAME="impacto" GIT_COMMITTER_EMAIL="impacto@solucode.invalid"

# 1. La serie como está hoy: cada parche, un commit sobre la versión actual.
declare -A viejo padre
git read-tree "v$actual"
previo="$(git rev-parse "v$actual^{commit}")"
for nombre in $(leer_serie); do
  if ! git apply --cached "$parches/$nombre.patch" 2>"$tmp/error"; then
    echo "parches/$nombre.patch no aplica sobre OpenCode $actual: los parches no son de esa versión." >&2
    sed 's/^/  /' "$tmp/error" >&2
    exit 1
  fi
  padre[$nombre]="$previo"
  previo="$(git commit-tree "$(git write-tree)" -p "$previo" -m "$nombre.patch")"
  viejo[$nombre]="$previo"
done

# 2. Cada parche sobre la versión nueva. Lo que se mezcla solo pasa al siguiente; lo que choca queda con sus
#    marcas, y un parche posterior que toque el mismo tramo choca también.
estrictos=0
solos=0
chocan=0
total=0
filas=""
declare -A chocados
previo="$(git rev-parse "v$nueva^{commit}")"
for nombre in $(leer_serie); do
  total=$((total + 1))
  git read-tree "$previo"
  if git apply --cached --check "$parches/$nombre.patch" 2>/dev/null; then
    estricto="aplica"
    estrictos=$((estrictos + 1))
  else
    estricto="no aplica"
  fi
  codigo=0
  salida="$(git merge-tree --write-tree --name-only --merge-base="${padre[$nombre]}" "$previo" "${viejo[$nombre]}" 2>"$tmp/error")" || codigo=$?
  if [ "$codigo" -gt 1 ]; then
    echo "git merge-tree falló con $nombre:" >&2
    cat "$tmp/error" >&2
    exit 1
  fi
  arbol="$(printf '%s\n' "$salida" | head -1)"
  if [ "$codigo" -eq 0 ]; then
    mezcla="se adapta solo"
    archivos=""
    solos=$((solos + 1))
  else
    mezcla="**conflicto**"
    chocan=$((chocan + 1))
    archivos=""
    while IFS= read -r archivo; do
      [ -n "$archivo" ] || break
      if [ -n "${chocados[$archivo]:-}" ]; then
        archivos+="\`$archivo\` (también en ${chocados[$archivo]}), "
      else
        archivos+="\`$archivo\`, "
        chocados[$archivo]="$nombre"
      fi
    done < <(printf '%s\n' "$salida" | tail -n +2)
    archivos="${archivos%, }"
  fi
  filas+="| $nombre | $estricto | $mezcla | $archivos |"$'\n'
  previo="$(git commit-tree "$arbol" -p "$previo" -m "$nombre.patch")"
done
unset GIT_INDEX_FILE

# 3. Cuánto cambió OpenCode, y cuánto de eso cae en archivos que tocan los parches.
resumen="$(git diff --shortstat "v$actual" "v$nueva" | sed 's/^ *//')"
git diff --name-only "v$actual" "v$nueva" | LC_ALL=C sort -u > "$tmp/cambiados"
grep -h '^diff --git a/' "$parches"/*.patch | sed -E 's#^diff --git a/(.+) b/.+$#\1#' | LC_ALL=C sort -u > "$tmp/nuestros"
tocados="$(wc -l < "$tmp/nuestros" | tr -d ' ')"
comunes="$(LC_ALL=C comm -12 "$tmp/cambiados" "$tmp/nuestros" | wc -l | tr -d ' ')"

# 4. La superficie de una versión y de la otra, sin parches: lo que OpenCode agregó o quitó.
bash "$raiz/script/inventario.sh" "$repo" "v$actual" > "$tmp/inventario-actual"
bash "$raiz/script/inventario.sh" "$repo" "v$nueva" > "$tmp/inventario-nueva"

cat <<EOF
## OpenCode $actual → $nueva

OpenCode cambió: $resumen. De los $tocados archivos que tocan los parches, cambió $comunes.

### Parches

De $total parches, $solos se adaptan solos con mezcla de tres vías ($estrictos de ellos aplican incluso tal cual) y **$chocan piden mano**.

| parche | \`git apply\` | mezcla de tres vías | archivos en conflicto |
|---|---|---|---|
$filas
Un parche que se adapta solo igual puede necesitar cambios: OpenCode pudo cambiar el comportamiento sin tocar
las mismas líneas. Eso lo dicen las pruebas y los tipos.

### Superficie que cambió en OpenCode

Lo que sigue llegó o se fue en archivos que quizá ningún parche toca. Cada línea pide una decisión: si SOLUCODE
lo quiere, lo cierra o le da lo mismo.

EOF
seccion=""
hubo=0
while IFS= read -r linea; do
  case "$linea" in
    "@@"* | "---"* | "+++"*) ;;
    " ["*) seccion="${linea# }" ;;
    "+["* | "-["*) seccion="${linea:1}" ;;
    "+"* | "-"*)
      if [ -n "$seccion" ]; then
        printf '\n**%s**\n\n' "$seccion"
        seccion=""
      fi
      printf -- '- `%s` %s\n' "${linea:0:1}" "${linea:1}"
      hubo=1
      ;;
  esac
done < <(diff -U 100000 "$tmp/inventario-actual" "$tmp/inventario-nueva" || true)
[ "$hubo" -eq 1 ] || echo "Sin cambios en el inventario."

cat <<EOF

### Qué sigue

1. \`bash script/serie.sh importar $actual <carpeta>\` y \`bash script/serie.sh rebasar $nueva <carpeta>\`: git se
   detiene en los conflictos de la tabla.
2. Pruebas y tipos en la carpeta (\`script/probar.sh\`), \`bash script/serie.sh exportar <carpeta>\`,
   \`bash script/inventario.sh <carpeta> > inventario.txt\`, y subir \`VERSION\` a $nueva y \`REVISION\` a 1.
3. El resto está en el README, en «Pasar a una versión nueva de OpenCode».
EOF
