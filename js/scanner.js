import { SCAN_INTERVAL_MS } from "./config.js";

export const isScanSupported = () =>
  typeof window.BarcodeDetector === "function" && Boolean(navigator.mediaDevices?.getUserMedia);

/**
 * Controla la cámara y el detector de códigos de barras.
 * @param {{dialog: HTMLDialogElement, video: HTMLVideoElement,
 *          onCode: (code: string) => void,
 *          onError: (reason: "insecure" | "unsupported" | "camera") => void}} options
 */
export function createScanner({ dialog, video, onCode, onError }) {
  let stream = null;
  let timer = null;
  let starting = false;

  function stop() {
    clearTimeout(timer);
    timer = null;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    video.pause();
    video.srcObject = null;
    if (dialog.open) dialog.close();
  }

  async function start() {
    if (starting || stream) return;
    if (!window.isSecureContext) return onError("insecure");
    if (!isScanSupported()) return onError("unsupported");

    starting = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    } catch {
      starting = false;
      return onError("camera");
    }

    const activeStream = stream;
    const Detector = window.BarcodeDetector;
    try {
      video.srcObject = activeStream;
      dialog.showModal();
      await video.play();
    } catch {
      stop();
      starting = false;
      return onError("camera");
    }

    let detector;
    try {
      detector = new Detector();
    } catch {
      stop();
      starting = false;
      return onError("unsupported");
    }
    starting = false;

    const tick = async () => {
      if (stream !== activeStream) return;
      try {
        const codes = await detector.detect(video);
        if (codes.length) {
          stop();
          onCode(codes[0].rawValue);
          return;
        }
      } catch {
        // Un cuadro sin lectura no es un error: se reintenta.
      }
      timer = setTimeout(tick, SCAN_INTERVAL_MS);
    };
    tick();
  }

  dialog.addEventListener("close", stop); // Esc o cierre manual apagan la cámara.
  return { start, stop };
}
