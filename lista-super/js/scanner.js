import { SCAN_INTERVAL_MS } from "./config.js";

export const isScanSupported = () => "BarcodeDetector" in window;

/**
 * Controla la cámara y el detector de códigos de barras.
 * @param {{dialog: HTMLDialogElement, video: HTMLVideoElement,
 *          onCode: (code: string) => void,
 *          onError: (reason: "unsupported" | "camera") => void}} options
 */
export function createScanner({ dialog, video, onCode, onError }) {
  let stream = null;
  let timer = null;

  function stop() {
    clearTimeout(timer);
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    if (dialog.open) dialog.close();
  }

  async function start() {
    if (!isScanSupported()) return onError("unsupported");
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    } catch {
      return onError("camera");
    }
    video.srcObject = stream;
    await video.play();
    dialog.showModal();

    const detector = new BarcodeDetector();
    const tick = async () => {
      if (!stream) return;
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
