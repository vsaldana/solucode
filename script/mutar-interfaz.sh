#!/usr/bin/env bash
# Rompe a propósito cada protección del frente interfaz y comprueba que su prueba falla.
# Uso: bash script/mutar-interfaz.sh <carpeta upstream/packages/tui> <bun>
# Una mutación que no cambia nada ("NO MUTA") cuenta como falla: hay que actualizar su expresión.
set -uo pipefail
cd "$1"
bun="$2"
total=0
malas=0

mutar() { # nombre, archivo, expresión de sed, pruebas...
  local nombre="$1" archivo="$2" expresion="$3"
  shift 3
  total=$((total + 1))
  cp "$archivo" "$archivo.orig"
  sed -i "$expresion" "$archivo"
  if cmp -s "$archivo" "$archivo.orig"; then
    echo "NO MUTA          $nombre (la expresión no cambió nada)"
    malas=$((malas + 1))
  elif "$bun" test --timeout 30000 "$@" >/dev/null 2>&1; then
    echo "SOBREVIVE        $nombre"
    malas=$((malas + 1))
  else
    echo "falla como debe  $nombre"
  fi
  mv "$archivo.orig" "$archivo"
}

mutar "texto tenue oscuro sin contraste" src/theme/assets/v2/solucode.json '0,/"300": "#8b9ca0"/s//"300": "#4a585c"/' test/theme/solucode.test.ts
mutar "fondo de línea agregada demasiado claro" src/theme/assets/v2/solucode.json 's/"added": "#[0-9a-f]\{6\}",/"added": "#5fae82",/' test/theme/solucode.test.ts
mutar "color de sintaxis ilegible" src/theme/assets/v2/solucode.json 's/"comment": "\$hue.neutral.300"/"comment": "$hue.neutral.500"/' test/theme/solucode.test.ts
mutar "el tema por omisión vuelve a opencode" src/theme/index.ts 's/export const DEFAULT_THEME = "solucode"/export const DEFAULT_THEME = "opencode"/' test/theme/solucode.test.ts test/context/theme.test.tsx
mutar "solucode no queda registrado" src/theme/index.ts 's/^    solucode: getSolucodeTheme(),$//' test/theme/solucode.test.ts
mutar "config sin tema no usa el tema por omisión" src/context/theme.tsx 's/const theme = name || DEFAULT_THEME/const theme = name || "opencode"/' test/context/theme.test.tsx
mutar "el saludo no se parte en titular y frase" src/component/greeting.tsx 's/return parts ? { hello: parts\[1\], phrase: parts\[2\] } : /return /' test/greeting.test.tsx
mutar "la frase del día no se dibuja" src/component/greeting.tsx 's/<Show when={value().phrase}>/<Show when={false}>/' test/greeting.test.tsx
mutar "el saludo pierde la alineación con el cuadro" src/routes/home.tsx 's/<Greeting indent={indent()} \/>/<Greeting indent={indent() + 4} \/>/' test/greeting.test.tsx
mutar "el emblema pierde la alineación con el cuadro" src/routes/home.tsx 's/<box flexShrink={0} paddingLeft={indent()}>/<box flexShrink={0} paddingLeft={indent() + 2}>/' test/greeting.test.tsx
mutar "el inicio no usa el emblema grande" src/component/logo.tsx 's/const large = () => dimensions().width >= 44 \&\& dimensions().height >= 24/const large = () => false/' test/greeting.test.tsx
mutar "el nombre del inicio vuelve a ir sin espaciar" src/component/logo.tsx 's/{compact() ? "SOLUCODE" : "S O L U C O D E"}/{"SOLUCODE"}/' test/greeting.test.tsx
mutar "al cerrar no se escribe el nombre" src/util/presentation.ts 's/"S O L U C O D E"/"SOLUCODE"/' test/util/presentation.test.ts
mutar "al cerrar el nombre va en otra fila" src/util/presentation.ts 's/index === 1 ? `   \${bold}/index === 2 ? `   ${bold}/' test/util/presentation.test.ts
mutar "un cambio en curso no se marca como cambio" src/routes/session/activity-preview.tsx '0,/          diff: true,/s///' test/util/activity.test.ts
mutar "un parche en curso no se marca como cambio" src/routes/session/activity-preview.tsx 's/text: input.patchText, diff: true }/text: input.patchText }/' test/util/activity.test.ts

echo "$((total - malas)) de $total fallan como deben"
exit $malas
