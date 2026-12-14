# Lista del súper

Lista de compras para el supermercado: escanea el código de barras (o escribe nombre y precio), suma o quita unidades, borra productos y ve el total en colones. Los datos se guardan en el navegador (`localStorage`).

## Estructura

```
lista-super/
├── index.html          Estructura de la página y la plantilla de cada producto
├── css/
│   ├── tokens.css      Colores, espacios, radios (modo claro y oscuro)
│   ├── base.css        Reset y estilos globales
│   └── components.css  Estilos de cada componente (BEM)
└── js/
    ├── main.js         Punto de entrada: conecta eventos, estado y vista
    ├── store.js        Estado: agregar, cambiar cantidad, borrar, totales (sin DOM)
    ├── ui.js           Única capa que toca el DOM
    ├── scanner.js      Cámara y lector de códigos de barras
    ├── storage.js      Lectura y escritura en localStorage
    ├── format.js       Formato de dinero, precios y plurales
    └── config.js       Moneda, claves de almacenamiento y textos
```

## Cómo probarlo

Los módulos de JavaScript necesitan un servidor (no funcionan abriendo el archivo con doble clic). Usa la extensión **Live Server** de VS Code, o en la terminal: `python3 -m http.server 8000` y abre http://localhost:8000. Para escanear, permite el acceso a la cámara y usa HTTPS o localhost. Si el navegador no ofrece `BarcodeDetector`, la aplicación carga el lector ZXing local desde `js/vendor/zxing.min.js`.

El lector ZXing Browser 0.2.1 se distribuye bajo licencia MIT; el texto de la licencia está en `js/vendor/ZXING-LICENSE.txt`.

## Publicar en GitHub Pages

Sube la carpeta a un repositorio → Settings → Pages → Deploy from a branch → `main` / `(root)`. Incluye también `js/vendor/zxing.min.js` para que funcione el lector de respaldo.

## Cómo cambiar cosas

- Moneda o textos: `js/config.js`.
- Colores y espacios: `css/tokens.css`.
- Reglas de la lista (por ejemplo, cómo se detectan duplicados): `js/store.js`.
