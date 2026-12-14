let scriptPromise;
let workerPromise;

const vendorUrl = (file) => new URL(`./vendor/tesseract/${file}`, import.meta.url).href;

function loadTesseract() {
  if (window.Tesseract?.createWorker) return Promise.resolve(window.Tesseract);

  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = vendorUrl("tesseract.min.js");
      script.async = true;
      script.onload = () => {
        if (window.Tesseract?.createWorker) resolve(window.Tesseract);
        else reject(new Error("Tesseract did not load."));
      };
      script.onerror = () => reject(new Error("Could not load Tesseract."));
      document.head.append(script);
    }).catch((error) => {
      scriptPromise = null;
      throw error;
    });
  }

  return scriptPromise;
}

function getWorker(onProgress) {
  if (!workerPromise) {
    workerPromise = loadTesseract()
      .then(({ createWorker }) => createWorker("spa", 1, {
        workerPath: vendorUrl("worker.min.js"),
        corePath: vendorUrl("tesseract-core-simd-lstm.wasm.js"),
        langPath: new URL("./vendor/tesseract/", import.meta.url).href,
        gzip: true,
        workerBlobURL: false,
        logger: ({ progress }) => {
          if (Number.isFinite(progress)) onProgress?.(progress);
        },
      }))
      .catch((error) => {
        workerPromise = null;
        throw error;
      });
  }

  return workerPromise;
}

async function toCanvas(image) {
  let source;
  let objectUrl;
  try {
    if (typeof createImageBitmap === "function") {
      source = await createImageBitmap(image);
    } else {
      objectUrl = URL.createObjectURL(image);
      source = await new Promise((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = () => reject(new Error("Could not decode the selected image."));
        element.src = objectUrl;
      });
    }

    const width = source.width || source.naturalWidth;
    const height = source.height || source.naturalHeight;
    if (!width || !height) throw new Error("The selected image has no dimensions.");
    const maxDimension = 2200;
    const scale = Math.min(1, maxDimension / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare the selected image for OCR.");
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    source?.close?.();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

function parseAmount(value) {
  const number = value.replace(/[^\d.,]/g, "");
  const separators = [number.lastIndexOf(","), number.lastIndexOf(".")];
  const decimalIndex = Math.max(...separators);
  const decimals = number.length - decimalIndex - 1;

  if (decimalIndex > 0 && decimals === 2) {
    const whole = number.slice(0, decimalIndex).replace(/\D/g, "");
    const fraction = number.slice(decimalIndex + 1).replace(/\D/g, "");
    return Number(`${whole}.${fraction}`);
  }

  return Number(number.replace(/\D/g, ""));
}

function priceCandidates(lines) {
  const candidates = [];
  const currencyPattern = /(?:₡|CRC|colones?)\s*([\d][\d.,\s\u00a0]*)/giu;
  const suffixPattern = /([\d][\d.,\s\u00a0]*)\s*(?:₡|CRC|colones?)/giu;
  const ocrCurrencyPrefix = /\b6(\d{3}[.,\s\u00a0]\d{3})\b/g;

  lines.forEach((line, lineIndex) => {
    for (const pattern of [currencyPattern, suffixPattern]) {
      pattern.lastIndex = 0;
      for (const match of line.matchAll(pattern)) {
        const amount = parseAmount(match[1]);
        if (Number.isFinite(amount) && amount > 0 && amount <= 100_000_000) {
          candidates.push({ amount, line, lineIndex, token: match[0] });
        }
      }
    }

    for (const match of line.matchAll(ocrCurrencyPrefix)) {
      const amount = parseAmount(match[1]);
      if (Number.isFinite(amount) && amount > 0 && amount <= 100_000_000) {
        candidates.push({ amount, line, lineIndex, token: match[0] });
      }
    }
  });

  if (candidates.length) return candidates;

  const groupedNumber = /\b\d{1,3}(?:[.,\s\u00a0]\d{3})+\b/g;
  lines.forEach((line, lineIndex) => {
    for (const match of line.matchAll(groupedNumber)) {
      const amount = parseAmount(match[0]);
      if (Number.isFinite(amount) && amount > 0 && amount <= 100_000_000) {
        candidates.push({ amount, line, lineIndex, token: match[0] });
      }
    }
  });

  return candidates;
}

function titleFromLines(lines, candidate) {
  const linesBeforePrice = lines.slice(0, candidate.lineIndex);
  const sameLineWithoutPrice = candidate.line.replace(candidate.token, " ");
  const titleLines = [...linesBeforePrice, sameLineWithoutPrice]
    .map((line) => line
      .replace(/(?:₡|CRC|colones?)\s*[\d.,\s\u00a0]+/giu, " ")
      .replace(/\b\d{5,}\b/g, " ")
      .replace(/[\u2022|*_~]/g, " ")
      .replace(/\s+/g, " ")
      .trim())
    .filter((line) =>
      line.length >= 3
      && line.length <= 100
      && /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/u.test(line)
      && !/^(?:hasta|antes|ahorra|ahorro|descuento|precio|c[oó]digo|sku|oferta|regular)\b/i.test(line)
    );

  return titleLines.slice(-4).join(" ").replace(/\s+/g, " ").trim();
}

export function parsePriceLabel(text) {
  const lines = String(text)
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const candidates = priceCandidates(lines);
  if (!candidates.length) return null;

  const regularPrices = candidates.filter((candidate) =>
    !/\b(?:hasta|antes|ahorra|ahorro|descuento|regular)\b/i.test(candidate.line)
  );
  if (!regularPrices.length) return null;
  const selected = regularPrices.reduce((largest, candidate) =>
    candidate.amount > largest.amount ? candidate : largest
  );
  const name = titleFromLines(lines, selected);

  return name ? { name, price: selected.amount } : null;
}

export async function readPriceLabel(image, onProgress) {
  let worker;
  try {
    worker = await getWorker(onProgress);
    const canvas = await toCanvas(image);
    const { data } = await worker.recognize(canvas);
    return parsePriceLabel(data.text);
  } catch (error) {
    if (worker) {
      await worker.terminate();
      workerPromise = null;
    }
    throw error;
  }
}
