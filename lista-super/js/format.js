import { CURRENCY_SYMBOL, LOCALE } from "./config.js";

/** @param {number} amount */
export const formatMoney = (amount) =>
  `${CURRENCY_SYMBOL}${Math.round(amount).toLocaleString(LOCALE)}`;

/** Devuelve un número >= 0, o null si el texto no es válido. */
export function parsePrice(text) {
  const value = Number.parseFloat(String(text).replace(",", "."));
  return Number.isFinite(value) && value >= 0 ? value : null;
}

export const pluralize = (n, one, many) => `${n} ${n === 1 ? one : many}`;
