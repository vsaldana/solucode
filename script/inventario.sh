#!/usr/bin/env bash
# Inventario de la superficie de SOLUCODE: comandos y opciones, rutas del servicio, migraciones de la base,
# herramientas, flags, variables de entorno y destinos de red. Una versión nueva de OpenCode puede traer algo de
# esto en archivos que ningún parche toca: los parches aplican, las pruebas pasan y nadie decide si SOLUCODE lo
# quiere. Entre 2.4.2 y 2.4.4 llegaron así las rutas browser-tunnel, flag y space, el comando machine update y
# cinco migraciones.
#
# Por archivos y también por declaración: una ruta nueva en un grupo que ya existía, o una opción nueva en un
# comando que ya existía, no cambia ningún nombre de archivo.
#
# Uso: script/inventario.sh <clon de OpenCode> [revisión]
#   sin revisión  el árbol de trabajo, con lo que agregan los parches (como queda tras script/aplicar.sh)
#   con revisión  ese commit o tag, sin tocar el árbol de trabajo
#
# inventario.txt guarda el de la versión publicada. verificar.yml lo compara: si cambió, hay que mirar la
# diferencia, decidir qué hacer con lo nuevo y regenerarlo:
#   bash script/inventario.sh <clon> > inventario.txt
set -euo pipefail
export LC_ALL=C

clon="${1:?falta el clon de OpenCode}"
rev="${2:-}"

# Archivos bajo una carpeta, relativos a ella, sin pruebas.
listar() {
  local carpeta="$1"
  if [ -n "$rev" ]; then
    git -C "$clon" ls-tree -r --name-only "$rev" -- "$carpeta/"
  else
    # El índice todavía nombra lo que un parche borró: se quita.
    comm -23 \
      <(git -C "$clon" ls-files --cached --others --exclude-standard -- "$carpeta/" | sort -u) \
      <(git -C "$clon" ls-files --deleted -- "$carpeta/" | sort -u)
  fi | sed "s#^$carpeta/##" | grep -v -E '(\.test\.tsx?$|(^|/)test/)' | sort -u
}

# Coincidencias de una expresión en el código que entra al binario, sin pruebas ni catálogos.
buscar() {
  local expresion="$1"
  local rutas=(packages/cli/src packages/core/src packages/server/src packages/tui/src packages/ai/src
    packages/schema/src packages/protocol/src packages/util/src packages/client/src packages/plugin/src
    ':!*.test.ts' ':!*.test.tsx' ':!*.json' ':!*.md' ':!*snapshot*' ':!*/generated/*'
    ':!packages/core/src/plugin/provider/*' ':!packages/tui/src/parsers-config.ts'
    ':!packages/tui/src/feature-plugins/system/storybook/*')
  if [ -n "$rev" ]; then
    git -C "$clon" grep -I -h -o -E "$expresion" "$rev" -- "${rutas[@]}" || true
  else
    git -C "$clon" grep --untracked -I -h -o -E "$expresion" -- "${rutas[@]}" || true
  fi
}

contenido() {
  if [ -n "$rev" ]; then git -C "$clon" show "$rev:$1"; else cat "$clon/$1"; fi
}

# El contenido de todos los .ts de una carpeta, uno tras otro, sin pruebas.
todo() {
  local carpeta="$1" archivo
  listar "$carpeta" | grep -E '\.tsx?$' | while IFS= read -r archivo; do
    contenido "$carpeta/$archivo"
    echo
  done
}

# Las rutas que declara el protocolo: «ruta MÉTODO (nombre)». La lista de archivos no alcanza: una ruta nueva en
# un grupo que ya existía no cambia ningún nombre de archivo. Una declaración puede ocupar varias líneas.
rutas_declaradas() {
  todo packages/protocol/src | perl -0777 -ne '
    while (/HttpApiEndpoint\.(\w+)\(\s*"([^"]+)"\s*,\s*(?:"([^"]+)"|([^,\s)]+))/g) {
      my $ruta = defined $3 ? $3 : "<$4>";
      print "$ruta " . uc($1) . " ($2)\n";
    }' | sort -u
}

# Los comandos y sus opciones, como los declara commands.ts: «comando subcomando» y «comando --opción». El
# anidamiento sale de la sangría. Una opción declarada fuera de un comando (las que comparten varios) queda como
# «(compartida)».
comandos_declarados() {
  contenido packages/cli/src/commands/commands.ts | perl -ne '
    my ($sangria) = /^(\s*)/;
    my $n = length $sangria;
    if (/Spec\.make\("([^"]+)"/) {
      pop @pila while @pila && $pila[-1][0] >= $n;
      push @pila, [$n, $1];
      print join(" ", map { $_->[1] } @pila) . "\n";
    }
    while (/(?:Cli)?Flag\.(?!with|map|at[A-Z]|optional\b|filter|or[A-Z])\w+\("([^"]+)"/g) {
      my @duenos = grep { $_->[0] < $n } @pila;
      my $dueno = @duenos ? join(" ", map { $_->[1] } @duenos) : "(compartida)";
      print "$dueno --$1\n";
    }' | sort -u
}

seccion() {
  echo
  echo "[$1]"
}

echo "# Inventario de superficie. Lo escribe script/inventario.sh: no se edita a mano."
seccion "comandos: packages/cli/src/commands/handlers"
listar packages/cli/src/commands/handlers
seccion "comandos y opciones declarados: packages/cli/src/commands/commands.ts"
comandos_declarados
seccion "rutas del servicio: packages/server/src/handlers"
listar packages/server/src/handlers
seccion "grupos del protocolo: packages/protocol/src/groups"
listar packages/protocol/src/groups
seccion "rutas declaradas en el protocolo: packages/protocol/src"
rutas_declaradas
seccion "migraciones de la base: packages/core/src/database/migration"
listar packages/core/src/database/migration
seccion "herramientas: packages/core/src/tool/plugin"
listar packages/core/src/tool/plugin
seccion "plugins internos: packages/core/src/plugin"
listar packages/core/src/plugin | grep -v -E '(^(provider|system-prompt)/|\.(md|txt)$)' || true
seccion "configuración: packages/schema/src/config"
listar packages/schema/src/config
seccion "flags: registry de packages/schema/src/config/flag.ts"
contenido packages/schema/src/config/flag.ts |
  sed -n '/^export const registry = {/,/^} as const/p' | sed -n -E 's/^  ([a-z0-9_]+):.*/\1/p' | sort -u
seccion "variables de entorno"
buscar '\b(OPENCODE|SOLUCODE)_[A-Z0-9_]+\b' | sort -u
seccion "destinos de red, fuera del catálogo de proveedores"
buscar 'https?://[A-Za-z0-9.-]+\.[A-Za-z]{2,}' | sed -E 's#^https?://##' | sort -u
