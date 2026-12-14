// Acceso a localStorage con manejo de errores (modo privado, cuota llena, etc.).
export function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Si no se puede guardar, la app sigue funcionando en memoria.
  }
}
