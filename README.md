# Training OS

[**Abrir la aplicación**](https://jtcorthorn.github.io/training-os/) · [Guía de instalación y uso](https://jtcorthorn.github.io/training-os/guide.html)

Diario de fuerza instalable para móvil y escritorio. Abre la app desde el enlace en Chrome o Safari y añádela a la pantalla de inicio. No necesitas una cuenta ni descargar el repositorio.

![Press inclinado con mancuernas](public/photos/move-1.webp)

- Programa editable de 11 días desde la primera apertura, sesiones repetibles, temporizador y volumen por grupo muscular.
- 15 demostraciones de cuatro poses con pausa, cámara lenta y ampliación. Las imágenes generadas con IA son orientativas y pueden contener errores.
- Interfaz en inglés y dictado local en español. En el micrófono del ejercicio prueba «Hice diez con veinte kilos». Revisa cada registro automático. La primera descarga de voz requiere unos 40 MB.
- Objetivos orientativos de repeticiones y carga según series comparables y repeticiones en reserva. Ajusta el plan a tu nivel. No sustituye una evaluación profesional.

## Privacidad y respaldo

El diario se guarda en IndexedDB del navegador. No hay cuenta, servidor de entrenamientos ni sincronización. El alojamiento recibe las solicitudes normales de archivos. Instala antes de empezar y usa siempre la misma instalación. En **Local data** puedes exportar e importar copias JSON sin cifrar y buscar actualizaciones. No publiques tus copias en GitHub.

## Ejecutar tu propia copia

Usa Node.js 24 y npm desde la raíz del repositorio.

```sh
npm ci
node coach.test.mjs
npm run build
npm start
```

Abre http://127.0.0.1:4273/ para probar. También puedes servir directamente la carpeta `docs/` por HTTPS, con la barra final en la URL. Para GitHub Pages selecciona la rama `main` y la carpeta `/docs`. No abras el HTML como archivo local. Tras modificar el código, recompila y publica la carpeta completa para actualizar la caché. Los archivos de voz se sirven desde el mismo sitio y se cargan al solicitar el dictado.

[Créditos y licencias de terceros](public/licenses.txt)
