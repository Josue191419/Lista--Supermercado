// Punto de entrada: conecta eventos con el estado (store) y la vista (ui).
import { MESSAGES } from "./config.js";
import { parsePrice } from "./format.js";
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

function handleScannedCode(code) {
  const known = store.findInCatalog(code);
  if (known) {
    ui.fillForm({ ...known, code });
    ui.showStatus(MESSAGES.codeKnown);
  } else {
    ui.fillForm({ code });
    ui.showStatus(MESSAGES.codeNew);
    ui.focusField("name");
  }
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
    };
    ui.showStatus(message[reason]);
  },
});

elements.form.addEventListener("submit", handleSubmit);
elements.items.addEventListener("click", handleListClick);
elements.clear.addEventListener("click", handleClear);
elements.scanButton.addEventListener("click", scanner.start);
elements.scannerClose.addEventListener("click", scanner.stop);

store.subscribe((state) => {
  setClearArmed(false);
  ui.renderState(state);
});

setClearArmed(false);
ui.renderState(store.getState());
