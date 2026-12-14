// Punto de entrada: conecta eventos con el estado (store) y la vista (ui).
import { MESSAGES } from "./config.js";
import { lookupPrice, lookupProduct } from "./catalog.js";
import { formatMoney, parsePrice } from "./format.js";
import { readPriceLabel } from "./price-label.js";
import { createScanner } from "./scanner.js";
import { createStore } from "./store.js";
import * as ui from "./ui.js";

const { elements } = ui;
const store = createStore();
let clearArmed = false;

function setClearArmed(armed) {
  clearArmed = armed;
  ui.setClearLabel(armed);
}

function handleSubmit(event) {
  event.preventDefault();
  const { name, priceText, code } = ui.readForm();
  const price = parsePrice(priceText);

  if (!name) {
    ui.showStatus(MESSAGES.nameRequired);
    return ui.focusField("name");
  }
  if (price === null) {
    ui.showStatus(MESSAGES.priceInvalid);
    return ui.focusField("price");
  }

  const { item, merged } = store.addItem({ name, price, code });
  ui.clearForm();
  ui.showStatus(merged ? MESSAGES.merged(item.name, item.qty) : MESSAGES.added(item.name));
}

function handleListClick(event) {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const id = button.closest(".item").dataset.id;

  const actions = {
    increase: () => store.changeQty(id, 1),
    decrease: () => store.changeQty(id, -1),
    remove: () => store.removeItem(id),
  };
  actions[button.dataset.action]?.();
}

function handleClear() {
  if (!clearArmed) return setClearArmed(true);
  store.clearItems();
}

async function handleScannedCode(code) {
  const known = store.findInCatalog(code);
  if (known) {
    const { item } = store.addItem({ ...known, code });
    ui.clearForm();
    ui.showStatus(MESSAGES.scannedAdded(item.name, formatMoney(item.price), "precio guardado"));
    return;
  }

  ui.showStatus(MESSAGES.scanLookup);
  let product;
  try {
    product = await lookupProduct(code);
  } catch {
    ui.fillForm({ code });
    ui.showStatus(MESSAGES.catalogLookupFailed);
    return;
  }
  if (!product) {
    ui.fillForm({ code });
    ui.showStatus(MESSAGES.productNotFound);
    return;
  }

  let price;
  try {
    price = await lookupPrice(code);
  } catch {
    ui.fillForm({ name: product.name, code });
    ui.showStatus(MESSAGES.priceLookupFailed(product.name));
    return;
  }
  if (!price) {
    ui.fillForm({ name: product.name, code });
    ui.showStatus(MESSAGES.priceUnavailable(product.name));
    return;
  }

  const { item } = store.addItem({ name: product.name, price: price.amount, code });
  ui.clearForm();
  const source = [price.date, price.location].filter(Boolean).join(" · ");
  ui.showStatus(MESSAGES.scannedAdded(item.name, formatMoney(item.price), source));
}

const scanner = createScanner({
  dialog: elements.scanner,
  video: elements.scannerVideo,
  onCode: handleScannedCode,
  onError: (reason) => {
    const message = {
      insecure: MESSAGES.scanInsecure,
      unsupported: MESSAGES.scanUnsupported,
      camera: MESSAGES.cameraDenied,
      fallback: MESSAGES.scanFallback,
      fallback: MESSAGES.scanFallback,
    };
    ui.showStatus(message[reason]);
  },
});

elements.form.addEventListener("submit", handleSubmit);
elements.items.addEventListener("click", handleListClick);
elements.clear.addEventListener("click", handleClear);
elements.scanButton.addEventListener("click", scanner.start);
elements.scannerClose.addEventListener("click", scanner.stop);
elements.priceLabelButton.addEventListener("click", () => elements.priceLabelInput.click());
elements.priceLabelInput.addEventListener("change", async () => {
  const image = elements.priceLabelInput.files?.[0];
  if (!image) return;

  elements.priceLabelButton.disabled = true;
  ui.showStatus(MESSAGES.ocrStarting);
  try {
    const result = await readPriceLabel(image, (progress) => {
      ui.showStatus(MESSAGES.ocrProgress(Math.round(progress * 100)));
    });
    if (!result) {
      ui.showStatus(MESSAGES.ocrNoRead);
      return;
    }

    ui.fillForm({ name: result.name, price: String(result.price) });
    ui.showStatus(MESSAGES.ocrRead(result.name, formatMoney(result.price)));
  } catch (error) {
    console.error("Could not read the price label image.", error);
    ui.showStatus(MESSAGES.ocrFailed);
  } finally {
    elements.priceLabelInput.value = "";
    elements.priceLabelButton.disabled = false;
  }
});

store.subscribe((state) => {
  setClearArmed(false);
  ui.renderState(state);
});

setClearArmed(false);
ui.renderState(store.getState());
