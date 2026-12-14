// Única capa que toca el DOM: lee el formulario y dibuja el estado.
import { MESSAGES } from "./config.js";
import { formatMoney, pluralize } from "./format.js";

const $ = (id) => document.getElementById(id);

export const elements = {
  form: $("item-form"),
  name: $("field-name"),
  price: $("field-price"),
  code: $("field-code"),
  status: $("status"),
  count: $("summary-count"),
  total: $("summary-total"),
  items: $("items"),
  empty: $("empty"),
  footer: $("list-footer"),
  clear: $("clear-button"),
  template: $("item-template"),
  scanButton: $("scan-button"),
  priceLabelButton: $("price-label-button"),
  priceLabelInput: $("price-label-input"),
  scanner: $("scanner"),
  scannerVideo: $("scanner-video"),
  scannerClose: $("scanner-close"),
};

function buildItem(item) {
  const node = elements.template.content.firstElementChild.cloneNode(true);
  const control = (action) => node.querySelector(`[data-action="${action}"]`);

  node.dataset.id = item.id;
  node.querySelector(".item__name").textContent = item.name;
  node.querySelector(".item__unit").textContent = `${formatMoney(item.price)} c/u`;
  node.querySelector(".item__subtotal").textContent = formatMoney(item.price * item.qty);
  node.querySelector(".item__qty").textContent = item.qty;

  control("decrease").setAttribute("aria-label", MESSAGES.decrease(item.name));
  control("decrease").disabled = item.qty <= 1;
  control("increase").setAttribute("aria-label", MESSAGES.increase(item.name));
  return node;
}

export function renderState({ items, total, units }) {
  elements.count.textContent = `${pluralize(items.length, "producto", "productos")} · ${pluralize(units, "unidad", "unidades")}`;
  elements.total.textContent = formatMoney(total);
  elements.empty.hidden = items.length > 0;
  elements.footer.hidden = items.length === 0;
  elements.items.replaceChildren(...items.map(buildItem));
}

export const readForm = () => ({
  name: elements.name.value.trim(),
  priceText: elements.price.value,
  code: elements.code.value.trim(),
});

export function fillForm({ name = "", price = "", code = "" }) {
  elements.name.value = name;
  elements.price.value = price;
  elements.code.value = code;
}

export const clearForm = () => fillForm({});
export const showStatus = (text = "") => { elements.status.textContent = text; };
export const focusField = (field) => elements[field].focus();
export const setClearLabel = (armed) => {
  elements.clear.textContent = armed ? MESSAGES.clearConfirm : MESSAGES.clear;
};
