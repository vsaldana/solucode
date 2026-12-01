# SOLUCODE

SOLUCODE es OpenCode (licencia MIT, [anomalyco/opencode](https://github.com/anomalyco/opencode)) con la marca de Solutoria.

Conserva la configuración (`%ProgramData%\opencode`, `~/.config/opencode`) y las variables `OPENCODE_*`. Los cambios están en `parches/`:

- el logo lleva un sigma blanco sobre un círculo turquesa antes de SOLUCODE, con «basado en OpenCode» debajo; se adapta al ancho de la terminal y también aparece al cerrar;
- el comando es `solucode`, y `solucode --version` dice `solucode v2.4.2-solucode.10 (basado en OpenCode 2.4.2)`;
- el título de la ventana dice SOLUCODE;
- mientras la terminal está abierta, descarga en segundo plano las versiones nuevas aprobadas por el router, sin opción de desactivarlo; quedan instaladas para la próxima apertura. `solucode upgrade` permite comprobar e instalar manualmente esa misma versión aprobada.
- al terminar una respuesta, puede sugerir el próximo mensaje; Tab o flecha derecha lo copia al editor, donde se puede modificar antes de enviarlo con Enter. Escribir descarta la sugerencia.
- los modelos del router no ofrecen selector ni comandos de esfuerzo; ese ajuste se administra en `router.conversus.digital`.
- durante una ejecución se ve la herramienta actual, avances parciales y el tiempo transcurrido junto al indicador inferior izquierdo, incluso con las animaciones desactivadas.
- si la carpeta de trabajo es la carpeta personal, un aviso sobre el cuadro de escritura pide cambiarse a la carpeta del proyecto.
- al abrirse, bajo el logo, saluda con el primer nombre de la persona y una frase de la hora o del calendario de Chile que arma el router.
- tiene interfaz propia: el tema `solucode`, con la turquesa de la marca sobre un fondo frío, y una pantalla de inicio que encabeza el saludo.

## Interfaz

Desde `.10` SOLUCODE deja de verse como OpenCode con otro logo.

**Tema `solucode`, por omisión.** La paleta sale de los minerales del cobre: la turquesa de la marca, el cobre, la
malaquita, la azurita, la cuprita y la pirita, sobre un neutro frío que no es gris. La turquesa es el color de
`build` y de lo que se puede elegir; el cobre, el de `plan`, el de la consola y el del código entre comillas
invertidas; la malaquita y la cuprita marcan lo agregado y lo quitado. Tiene modo oscuro y modo claro, y sigue al de
la terminal. Quien ya eligió un tema lo conserva, y `/theme` permite volver a `opencode`.

El tema no se edita a mano. `script/tema.mjs` define cada tono una vez, en OKLCH, y de ahí saca sus nueve pasos para
cada modo; al escribir el archivo revisa el contraste de los pares que se leen y falla si alguno baja del mínimo
(7 a 1 para el texto, 4,5 a 1 para lo tenue y los colores). `test/theme/solucode.test.ts` revisa lo mismo sobre el
tema ya resuelto, también dentro de una ventana.

```bash
node script/tema.mjs upstream/packages/tui/src/theme/assets/v2/solucode.json
```

**Pantalla de inicio.** El emblema crece al doble de detalle cuando la terminal tiene 44 columnas y 24 filas, con el
borde del disco suavizado contra el fondo. El nombre va en la letra de la terminal, espaciado, y ya no en letras de
bloque. La primera oración del saludo es el titular y el resto, la frase del día, en tono tenue: sus dos líneas
quedan reservadas desde el principio. Emblema, saludo y aviso de actualización comparten el borde izquierdo del
texto del cuadro para escribir. Al cerrar, el emblema pequeño lleva el mismo nombre espaciado.

**Textos y actividad.** El cuadro para escribir sugiere en español («Pide lo que necesites…»). En la vista de
actividad, las líneas de un cambio llevan el color de lo agregado y de lo quitado. Las ayudas `agents` y `commands`
bajo el cuadro siguen en inglés: 25 pruebas de OpenCode las usan como señal de que la pantalla cargó, y traducir la
terminal entera es un frente aparte.

**Ver la interfaz sin abrirla.** `script/capturas/capturas.test.tsx` dibuja la TUI real con una sesión de ejemplo y
guarda cada pantalla; `script/capturas/render.mjs` las convierte en una página para el navegador, lado a lado si se
le pasan dos carpetas.

```bash
cp script/capturas/capturas.test.tsx upstream/packages/tui/test/zz-capturas.test.tsx
(cd upstream/packages/tui && CAPTURAS_DIR=/tmp/capturas/nuevo bun test test/zz-capturas.test.tsx)
node script/capturas/render.mjs /tmp/capturas/ver.html "SOLUCODE" /tmp/capturas/nuevo::nuevo
```

`CAPTURAS_TEMA=opencode` dibuja con otro tema y `CAPTURAS_SOLO=inicio,sesion` elige pantallas. La copia dentro de
`upstream` es de trabajo y no va en ningún parche.

**Mutaciones.** `script/mutar-interfaz.sh <upstream/packages/tui> <bun>` rompe a propósito cada protección de este
frente (contraste, tema por omisión, saludo en dos líneas, alineación, emblema, nombre al cerrar, color de los
cambios) y comprueba que su prueba falla. El 01-12-2026 fallaron como deben las 16.

## Aviso de carpeta personal

El 30-11-2026 un desarrollador abrió SOLUCODE en `C:\Users\<usuario>`, que era un repositorio git. El router
respondió cada mensaje en menos de dos segundos, pero la pantalla quedó en "Esperando respuesta". Antes de mostrar
la primera parte de una respuesta, OpenCode espera la copia de la carpeta de trabajo que usa para deshacer cambios
(`packages/core/src/session/runner/step.ts`). Con la carpeta personal como repositorio, esa copia es el perfil
entero y no termina.

Desde `.6`, cuando la carpeta de trabajo es la carpeta personal, sobre el cuadro de escritura aparece un aviso en
el color de advertencia, en el inicio y dentro de una sesión. Pide escribir `/cd` con la carpeta del proyecto, o
cerrar SOLUCODE y abrirlo desde esa carpeta. Si la carpeta personal tiene `.git`, el aviso dice también que la
respuesta se puede quedar esperando. Una subcarpeta de la carpeta personal no lleva aviso, porque la copia abarca
solo la carpeta de trabajo. El aviso no cambia el funcionamiento ni la copia.

## Saludo al abrir

Desde `.8`, la pantalla de inicio muestra bajo el logo un saludo con el primer nombre de la persona, como
"Buenas tardes, Víctor. Que la sobremesa no se note en el código." Lo arma el router en `GET /api/v1/saludo`, con
la llave de `ROUTER_LLAVE`, según la hora, el día, los feriados de Chile y si la persona vuelve después de 7 días o
más sin consultar. Las frases viven en el router (`apps/router/saludo.go` de conversusgo): cambiarlas no pide una
versión nueva de SOLUCODE.

SOLUCODE pide el saludo una vez por apertura y espera a lo más 2 segundos. Sin llave, sin red, con un router que no
tenga la ruta o que tarde más, saluda por la hora del equipo sin nombre ("Buenos días", "Buenas tardes" o "Buenas
noches"). El cuadro para escribir no espera el saludo, y su línea queda reservada desde el principio para que nada
salte. `SOLUCODE_ROUTER_URL` cambia la dirección del router, para las pruebas.

## Actividad durante la ejecución

El modo compacto mantiene visible la herramienta actual aunque otras ya hayan terminado. Muestra la salida viva
del comando activo y hasta dos vistas breves: la herramienta actual y el último cambio reportado del grupo abierto.
Los argumentos parciales se identifican como «sin ejecutar»; las propuestas de edición y escritura, como «sin confirmar».
Los cambios reportados por las herramientas se muestran cuando llegan, sin esperar la respuesta final.
Las vistas de edición ocupan como máximo seis líneas de texto; el resumen permite desplegar el detalle completo.
En modo compacto el razonamiento permanece colapsado y las preferencias de detalle existentes se conservan.

El contador usa el inicio real de la ejecución y continúa entre herramientas y llamadas al modelo. Se restaura
al cambiar de sesión o reabrir una ejecución activa, y deja de actualizarse al finalizar, interrumpir o cerrar la vista.
Mientras aún no llega el inicio del servidor muestra `--:--`. En terminales estrechas se da prioridad al contador
y a «esc detener» sobre los atajos secundarios. No se muestran porcentajes ni avances estimados.

## Sugerencias de próximo mensaje

Se activan por omisión y se pueden desactivar en `/experiments`, «Sugerir próximo mensaje»,
o en la configuración de la terminal con `experimental.solucode-suggestions: false`.
Solo aparecen con el editor vacío después de una ejecución exitosa observada en esa terminal.
No se generan al abrir el historial, después de errores ni mientras hay un borrador.

Cada sugerencia hace una llamada breve adicional al modelo que respondió, sin herramientas.
Envía solo texto del último intercambio, acotado a 3.000 caracteres de entrada y 5.000 de respuesta,
y solicita hasta 128 tokens de salida. Puede decidir que no hay nada que sugerir.
El consumo se registra en el router; el contador de la conversación de OpenCode no suma estas
generaciones auxiliares. La solicitud incluye la sesión y `x-solucode-purpose: prompt-suggestion`,
además de una instrucción de sistema que identifica la llamada automática. No agrega mensajes al historial.

## Instalar

En PowerShell, con la llave que entrega el router:

```powershell
irm https://router.conversus.digital/instalar.ps1 | iex
```

## Cómo se arma

- `VERSION` es la versión de OpenCode de la que parte SOLUCODE.
- `REVISION` es la revisión SOLUCODE para compilaciones manuales; los releases usan el tag completo, también dentro del ejecutable y del servicio.
- `script/aplicar.sh <versión> <carpeta>` trae OpenCode en esa versión y le aplica `parches/solucode.patch`. Si el parche ya no calza, prueba `parches/marca.py`, que hace los mismos cambios buscando los textos.
- Después aplica obligatoriamente `parches/sugerencias.patch`; si no calza, falla y hay que adaptarlo. Usa una carpeta nueva: el guion no borra destinos existentes.
- Aplica también `parches/autoactualizacion.patch`, con el cliente de actualizaciones y sus pruebas de Windows.
- Aplica `parches/sigma.patch`, con el emblema de marca para la terminal. Su paleta fija pertenece al dibujo; el nombre y la leyenda conservan los colores del tema.
- Aplica `parches/actividad.patch`, con las vistas parciales de herramientas, su estado actual y el contador de ejecución.
- Aplica `parches/carpeta-personal.patch`, con el aviso cuando la carpeta de trabajo es la carpeta personal.
- Aplica `parches/actualizacion-obligatoria.patch`, que hace obligatoria la actualización aprobada por el router.
- Aplica `parches/saludo.patch`, con el saludo de la pantalla de inicio, y `parches/actualizacion-reintento.patch`, que espera al antivirus al actualizar.
- Finalmente aplica `parches/interfaz.patch`, con el tema `solucode`, la pantalla de inicio y los textos del cuadro para escribir.
- `script/probar.sh`, desde el clon con sus dependencias, regenera el cliente y prueba lógica, terminal, generación y tipos. `verificar.yml` lo hace en Linux y Windows; Linux ejecuta también `bun run check`.
- `.github/workflows/compilar.yml` compila igual que el `build-cli` de OpenCode:
  - con un tag `v<versión>-solucode.<n>` publica el release con `solucode-windows-x64.zip`;
  - cada lunes revisa si hay una versión nueva de OpenCode y publica un prerelease, o abre un issue si no compila.

## Pasar a una versión nueva de OpenCode

1. Revisa el prerelease automático, o el issue si no compiló.
2. Si hace falta, ajusta `parches/marca.py`. En un clon nuevo de OpenCode aplica solo `marca.py` para regenerar `parches/solucode.patch`; después adapta `parches/sugerencias.patch` por separado, sin duplicar los cambios de marca. Regenera el cliente y ejecuta `verificar.yml` antes de publicar.
3. Sube `VERSION`, haz commit y crea el tag `v<nueva>-solucode.1`.
4. En conversusgo, cambia la versión fija del instalador del router (`apps/router`).

El exe no está firmado con Authenticode: el de OpenCode lo firma OpenCode, y esta compilación no tiene su certificado.

## Actualización aprobada por el router

El cliente instalado en `%LOCALAPPDATA%\solucode\solucode.exe` consulta al abrir la TUI y cada diez minutos
`https://router.conversus.digital/solucode/actualizacion.json`. Solo acepta `{version, url, sha256}` para
un ZIP del release exacto de `vsaldana/solucode`, con una versión completa mayor que la instalada.
Comprueba el SHA256, los tres archivos esperados, su integridad y la versión interna del ejecutable.
Nunca ejecuta el instalador ni descarga una actualización de OpenCode original.

El reemplazo conserva la imagen de los procesos abiertos; si Windows exige renombrarla antes de promover
el candidato, restaura la anterior si la promoción falla.
La sesión actual continúa. Al reabrir se renueva el servicio solamente si no hay otros clientes, sesiones
ni trabajos en curso. Si hay actividad o no se puede comprobar su estado, se conserva el servicio anterior
y se avisa. Los errores de red, descarga o permisos dejan la versión anterior disponible y se reintentan.
El cierre de la TUI cancela una descarga en curso; la próxima apertura vuelve a comprobarla.

Desde `.7` la actualización es obligatoria. Ni la política `update` (`disable` o `notify`, en la
configuración del usuario o en `%ProgramData%\opencode\opencode.jsonc`) ni `OPENCODE_DISABLE_AUTOUPDATE`
la apagan o la dejan en aviso. Hasta `.6` sí lo hacían, y el instalador anterior al 27-11-2026 dejaba
`OPENCODE_DISABLE_AUTOUPDATE` en el usuario. Una terminal abierta antes de reinstalar conserva esa variable.
La comprobación corre solo con la TUI abierta y solo en el ejecutable instalado: una copia en otra carpeta,
o un uso sin TUI, no se actualiza sola.
Para pasar desde `.2` o anteriores hay que ejecutar el instalador de producción una vez, porque esas
versiones deshabilitaban la autoactualización. El router publica una versión solamente después de aprobar
su release y hash. Las respuestas antiguas del manifiesto nunca provocan un downgrade.

Desde `.9` el reemplazo espera al antivirus. El 30-11-2026 un desarrollador corrió `solucode upgrade` de `.3`
a `.7` y Windows respondió EBUSY: otro programa tenía abierto el ejecutable recién bajado, que el actualizador
acababa de ejecutar para leer su versión. Hasta `.8` el actualizador se rinde al primer rechazo, restaura la
versión anterior y el error de la carpeta temporal tapa al primero. Desde `.9` reintenta por un minuto, desde
100 ms y hasta 2 s entre intentos, y cada intento deja todo como estaba si falla. Borrar la carpeta temporal
ya no hace fallar la actualización: si Windows no la deja borrar, la barre el intento siguiente.
La corrección viaja dentro de `.9`. Quien esté en `.8` o antes actualiza con el código anterior, y si ese
intento falla igual, el instalador de producción reemplaza el programa sin ese paso.
