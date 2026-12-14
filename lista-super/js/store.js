import { STORAGE_KEYS } from "./config.js";
import { read, write } from "./storage.js";

/**
 * @typedef {Object} Item
 * @property {string} id
 * @property {string} name
 * @property {number} price  Precio por unidad.
 * @property {number} qty
 * @property {string} code   Código de barras (puede estar vacío).
 */

const makeId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;

/** Estado de la lista y su catálogo de códigos conocidos. No toca el DOM. */
export function createStore() {
  /** @type {Item[]} */
  let items = read(STORAGE_KEYS.items, []);
  /** @type {Record<string, {name: string, price: number}>} */
  let catalog = read(STORAGE_KEYS.catalog, {});
  const listeners = new Set();

  const getState = () => ({
    items,
    total: items.reduce((sum, i) => sum + i.price * i.qty, 0),
    units: items.reduce((sum, i) => sum + i.qty, 0),
  });

  function commit() {
    write(STORAGE_KEYS.items, items);
    write(STORAGE_KEYS.catalog, catalog);
    listeners.forEach((listener) => listener(getState()));
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  /** Si el producto ya existe, suma una unidad en vez de duplicarlo. */
  function addItem({ name, price, code }) {
    const existing = items.find(
      (i) => (code && i.code === code) || (i.name.toLowerCase() === name.toLowerCase() && i.price === price)
    );
    let item;
    if (existing) {
      item = { ...existing, name, price, code: code || existing.code, qty: existing.qty + 1 };
      items = items.map((i) => (i.id === item.id ? item : i));
    } else {
      item = { id: makeId(), name, price, qty: 1, code };
      items = [item, ...items];
    }
    if (code) catalog = { ...catalog, [code]: { name, price } };
    commit();
    return { item, merged: Boolean(existing) };
  }

  function changeQty(id, delta) {
    items = items.map((i) => (i.id === id ? { ...i, qty: Math.max(1, i.qty + delta) } : i));
    commit();
  }

  function removeItem(id) {
    items = items.filter((i) => i.id !== id);
    commit();
  }

  function clearItems() {
    items = [];
    commit();
  }

  const findInCatalog = (code) => catalog[code] ?? null;

  return { getState, subscribe, addItem, changeQty, removeItem, clearItems, findInCatalog };
}
