# APK de Rutas Conductores (Android)

Este proyecto envuelve la misma app web en una aplicación Android. GitHub la compila gratis y te da el archivo `.apk`.

## Pasos
1. **Pega tu URL de Google Apps Script** (la que termina en `/exec`, la misma de tu web) en el archivo `www/config.js`, entre las comillas.
2. Usa tu repositorio `miguelmarqueznavarro-hue/rutas-conductores` y sube estos archivos a la raíz del repositorio.
3. Sube al repositorio ("Add file" > "Upload files"): la carpeta `www` completa (con `lib` dentro), `package.json`, `capacitor.config.json` y `.gitignore`.
4. Crea el compilador: "Add file" > "Create new file". En el nombre escribe `.github/workflows/build-apk.yml` (las barras crean las carpetas) y pega dentro el contenido del archivo `build-apk.yml` de esta carpeta. Pulsa "Commit changes".
5. Entra en la pestaña **Actions**. Si no se ha iniciado solo, abre "Compilar APK" > "Run workflow". Tarda entre 5 y 10 minutos.
6. Cuando termine con un check verde, abre la ejecución y, abajo, en **Artifacts**, descarga `rutas-conductores-apk` (un zip que contiene `app-debug.apk`).
7. Pasa el APK al móvil (descarga directa, correo o cable) y ábrelo. Android pedirá permiso para "instalar apps desconocidas" desde esa fuente. En un móvil de empresa puede estar bloqueado: consulta con TI.

Si la compilación falla, abre la ejecución en rojo y copia el mensaje de error: con eso se corrige.

## Cómo se usa
Igual que la web: se entra como conductor y, al final de la pantalla, "Administrador" pide la contraseña para subir y publicar el PDF del día. Los datos vienen de Google Apps Script, igual que en la web.

## A tener en cuenta
- Solo Android. Es un APK de pruebas (firmado con clave de depuración), válido para instalar directamente, pero no para Google Play.
- La app usa el icono por defecto de Capacitor.
- Los archivos de la web van dentro del APK. Si cambias algo en `www` (por ejemplo una versión nueva de la web), sube los archivos y vuelve a compilar.
- Cada compilación se firma con una clave distinta, así que para instalar una versión nueva hay que **desinstalar antes la anterior**.
