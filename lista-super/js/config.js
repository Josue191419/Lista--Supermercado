// Constantes y textos de la app. Cambiar moneda, claves o mensajes se hace solo aquí.
export const CURRENCY_SYMBOL = "₡";
export const LOCALE = "es-CR";
export const SCAN_INTERVAL_MS = 250;

export const STORAGE_KEYS = {
  items: "lista-super:items",
  catalog: "lista-super:catalog",
};

export const MESSAGES = {
  nameRequired: "Escribe el nombre del producto.",
  priceInvalid: "Escribe un precio válido.",
  added: (name) => `Agregado: ${name}.`,
  merged: (name, qty) => `Ya estaba en la lista: ahora tienes ${qty} de ${name}.`,
  scanUnsupported: "Este navegador no puede escanear. Escribe el nombre y el precio a mano.",
  scanInsecure: "Para usar la cámara, abre esta página con HTTPS o desde localhost.",
  scanFallback: "No se pudo cargar el lector de respaldo. Recarga la página e inténtalo otra vez.",
  cameraDenied: "No se pudo abrir la cámara. Revisa el permiso o escribe los datos a mano.",
  codeKnown: "Producto conocido. Revisa el precio y toca Agregar.",
  codeNew: "Código leído. Escribe el nombre y el precio.",
  clear: "Vaciar lista",
  clearConfirm: "Toca otra vez para vaciar",
  decrease: (name) => `Quitar una unidad de ${name}`,
  increase: (name) => `Agregar una unidad de ${name}`,
};
