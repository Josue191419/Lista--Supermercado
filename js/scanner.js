import { SCAN_INTERVAL_MS } from "./config.js";

const RETAIL_FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "itf"];

export const isScanSupported = () => Boolean(navigator.mediaDevices?.getUserMedia);

let fallbackPromise;

function loadFallback() {
  if (window.ZXingBrowser?.BrowserMultiFormatReader) {
    return Promise.resolve(window.ZXingBrowser);
  }

  if (!fallbackPromise) {
    fallbackPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = new URL("./vendor/zxing.min.js", import.meta.url).href;
      script.async = true;
      script.onload = () => {
        const library = window.ZXingBrowser;
        if (library?.BrowserMultiFormatReader) resolve(library);
        else reject(new Error("ZXing browser reader did not load."));
      };
      script.onerror = () => reject(new Error("Could not load the ZXing browser reader."));
      document.head.append(script);
    }).catch((error) => {
      fallbackPromise = null;
      throw error;
    });
  }

  return fallbackPromise;
}

async function createNativeDetector() {
  const Detector = window.BarcodeDetector;
  if (typeof Detector !== "function") return null;

  try {
    if (typeof Detector.getSupportedFormats === "function") {
      const supported = await Detector.getSupportedFormats();
      const formats = RETAIL_FORMATS.filter((format) => supported.includes(format));
      if (formats.length === 0) return null;
      return new Detector({ formats });
    }
    return new Detector();
  } catch {
    return null;
  }
}

/**
 * Controla la cámara y usa BarcodeDetector o ZXing como lector de respaldo.
 * @param {{dialog: HTMLDialogElement, video: HTMLVideoElement,
 *          onCode: (code: string) => void,
 *          onError: (reason: "insecure" | "unsupported" | "camera" | "fallback") => void}} options
 */
export function createScanner({ dialog, video, onCode, onError }) {
  let stream = null;
  let fallbackControls = null;
  let timer = null;
  let starting = false;
  let generation = 0;

  function stop() {
    generation += 1;
    starting = false;
    clearTimeout(timer);
    timer = null;
    fallbackControls?.stop();
    fallbackControls = null;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    video.pause();
    video.srcObject = null;
    if (dialog.open) dialog.close();
  }

  async function startNative(detector, runId) {
    let cameraStream;
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      if (runId !== generation) {
        cameraStream.getTracks().forEach((track) => track.stop());
        return;
      }

      stream = cameraStream;
      video.srcObject = cameraStream;
      dialog.showModal();
      await video.play();
      if (runId !== generation) return;
    } catch {
      if (runId === generation) {
        stop();
        onError("camera");
      } else {
        cameraStream?.getTracks().forEach((track) => track.stop());
      }
      return;
    }

    starting = false;
    const tick = async () => {
      if (runId !== generation || !stream) return;
      try {
        const codes = await detector.detect(video);
        if (runId !== generation) return;
        if (codes.length) {
          stop();
          onCode(codes[0].rawValue);
          return;
        }
      } catch {
        // A frame may not be ready to decode yet; retry with the next frame.
      }
      if (runId === generation) timer = setTimeout(tick, SCAN_INTERVAL_MS);
    };
    tick();
  }

  async function startFallback(runId) {
    let library;
    try {
      library = await loadFallback();
    } catch {
      if (runId === generation) {
        stop();
        onError("fallback");
      }
      return;
    }
    if (runId !== generation) return;

    try {
      const reader = new library.BrowserMultiFormatReader();
      dialog.showModal();
      const controls = await reader.decodeFromVideoDevice(undefined, video, (result, _error, callbackControls) => {
        if (!result || runId !== generation) return;
        callbackControls?.stop();
        stop();
        onCode(result.getText());
      });

      if (runId !== generation) {
        controls.stop();
        return;
      }
      fallbackControls = controls;
      starting = false;
    } catch {
      if (runId === generation) {
        stop();
        onError("camera");
      }
    }
  }

  async function start() {
    if (starting || stream || fallbackControls) return;
    if (!window.isSecureContext) return onError("insecure");
    if (!isScanSupported()) return onError("unsupported");

    starting = true;
    const runId = ++generation;
    const detector = await createNativeDetector();
    if (runId !== generation) return;
    if (detector) return startNative(detector, runId);
    return startFallback(runId);
  }

  dialog.addEventListener("close", stop);
  return { start, stop };
}
