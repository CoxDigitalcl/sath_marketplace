# Cobertura obligatoria de proveedores — 2026-11-30

## Solicitud y alcance

La captura del cliente solicita exigir la ubicación donde se presta un servicio al
registrar la cuenta o crear el servicio. Se conserva el modelo existente: una región
y una o más comunas en `provider_profiles`, heredadas por todos sus servicios
presenciales e híbridos. No se agrega un campo separado de ciudad ni cobertura por
servicio.

El registro de proveedores ahora solicita esos datos; el esquema del endpoint los
valida y el controlador de identidad guarda la cobertura canónica dentro de la
transacción existente de usuario y perfil. El registro de clientes conserva sus
requisitos anteriores.

El selector compartido exige también al menos una comuna: el atributo `required`
del selector regional por sí solo no cubría el grupo. Usa validación nativa y
`setCustomValidity`, mensaje junto al grupo, descripción accesible y foco nativo.
Marcar cualquier comuna satisface el requisito. Cambiar de región reinicia las
comunas; quitar la última vuelve a invalidar la selección.

El formulario de servicios comprueba la cobertura del perfil, explica cómo
completarla y enfoca esa sección si falta. El servicio del backend verifica la
cobertura antes de insertar servicios presenciales/híbridos o recibir su modalidad
en una edición, con bloqueo `FOR SHARE` dentro de la transacción. Devuelve
`PROVIDER_COVERAGE_REQUIRED` si falta una región o comuna válida. Los servicios
online conservan su alcance sin restricción geográfica. El perfil rechaza borrar
explícitamente toda la cobertura; las peticiones parciales que omiten ambos campos
conservan los datos existentes.

Los proveedores legados sin cobertura deben completarla en Perfil y KYC antes de
crear servicios presenciales o híbridos. No se rellenan ubicaciones supuestas ni
se retiran publicaciones existentes automáticamente.

## Riesgo y comprobaciones

El riesgo concreto es aceptar una cuenta o servicio sin ubicación utilizable, o
bloquear por error una selección válida. Se cambian formularios, validación,
persistencia del registro y comprobación de cobertura. Se reutilizan catálogo,
columnas y migración de cobertura existentes; no hay cambio de esquema.

- 56 pruebas focalizadas pasan (1,35 s del runner): cobertura, registro,
  persistencia transaccional con cliente simulado, bloqueo de vaciado del perfil,
  creación/edición de modalidad, revisiones y validación de servicios, y wiring de
  permisos. Incluyen región ausente/desconocida, comuna ajena a la región y rollback
  previo a cualquier inserción. No se ejecutó una integración con PostgreSQL real.
- TypeScript y lint pasan; `git diff --check` no detecta errores.
- Build de producción pasa (12,93 s), con salida temporal en
  `tmp/coverage-required-20261130/build` para conservar el `dist` preexistente.
  Vite advierte Browserslist antiguo y un chunk mayor a 500 kB.
- Chrome local pasa seis escenarios del componente real (4,84 s): registro sin
  región/comunas y foco, selección por teclado, quitar última comuna/cambiar región,
  payload de registro válido, modalidades sin cobertura y servicio presencial con
  cobertura. Solicitudes API simuladas; no se crearon cuentas reales. Sin errores
  JavaScript. Anchos 375/320 px sin desbordamiento horizontal; captura de 320 px
  inspeccionada visualmente.

El ensayo de navegador y sus resultados están en
`tmp/coverage-required-20261130/{run-browser.mjs,verify.mjs,verification.json}`.
El primer intento de navegador fue bloqueado por aislamiento de red; la ejecución
con servidor temporal y Chrome juntos fuera del aislamiento completó el ensayo.

Se consultó Modern Web Guidance con telemetría desactivada. La CLI no logró acceso
al registro npm y el reintento offline devolvió `ENOTCACHED`; se usaron las guías
globales locales `forms` y `required-field-feedback`. Aplican validación nativa,
errores tras intentar enviar, texto asociado y foco, sin dependencias nuevas.

## Estado de entrega

Implementación y validación locales, sin commit, push ni despliegue en esta tarea.
Se preservan cambios previos del workspace, incluidos los de moderación en
`ServiceForm.tsx` y `serviceRevisionService.js`. No se modificaron pagos ni
configuración de producción.

Se aplica el acuerdo de entrega proporcional del 2026-10-25: la evidencia local es
suficiente para esta corrección; no requiere Actions, artifacts remotos ni nuevos
servicios. Las referencias históricas de entrega permanecen como historial y no
constituyen autorización nueva de publicación ni obligación de usar `main`.

## Preparación de la publicación autorizada

El usuario autorizó después publicar en producción y verificar ambos bloqueos.
Se preparó una entrega aislada sobre `195947962cf56da9c9a946c761ce1d8de80b7f64`,
confirmado como HEAD limpio de cPanel y `main`. Se conservaron la comprobación de
multimedia y los cambios de pagos posteriores al checkout original. La validación
mantiene `error.issues` y la API de Zod 4.6.7 utilizada en producción.

Se comprobó por lectura que `coverage_area` admite 255 caracteres: las coberturas
extensas ahora muestran un resumen por cantidad; todas sus comunas siguen en JSONB.
No requiere migración. Se actualizó el fixture antiguo que permitía registrar un
proveedor sin cobertura para reflejar el requisito solicitado.

Validación de la entrega final: 250/250 pruebas locales pasan, ninguna omitida,
incluida PostgreSQL 17 real desechable (9,67 s). Lint, TypeScript, secretos,
validación de migraciones, build y presupuesto pasan. Se repitió Chrome sobre los
componentes exactos de la entrega: seis escenarios correctos, sin errores JS.
Los primeros fallos de la suite HTTP dentro del sandbox fueron `EACCES`; la suite
completa pasó al ejecutarla con acceso al servidor local de pruebas.

Las protecciones vigentes exigen `Quality gate` y `Clean schema`, con administrador
incluido. Se conservarán ambas y sus permisos `contents: read`. Se utiliza la rama
`release/coverage-required-20261130`, conforme al precedente de este proyecto, para
evitar el trigger duplicado de push a `codex/**`. Se prevé una ejecución por PR y
una por integración a main, sin artifacts ni dispatch/rerun manual.

Despliegue previsto: actualización fast-forward de main en cPanel y reinicio
Passenger. El lockfile no cambia: se reutiliza la instalación vigente. Verificación
del registro mediante solicitudes públicas inválidas; verificación del servicio
mediante el backend desplegado y SQL real dentro de una transacción que se revierte,
sin notificaciones ni publicaciones persistentes. Se comprobarán salud, assets y
logs. Reversión preparada a la versión anterior si fallan las comprobaciones.
