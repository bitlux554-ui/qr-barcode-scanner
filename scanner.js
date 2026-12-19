
/*
 * ADVANCED QR & BARCODE SCANNER
 * Engine foundation: ZXing
 */

const AdvancedScanner = (() => {
  let reader = null;
  let controls = null;
  let video = null;
  let active = false;
  let currentMode = 0;
  let lastResult = "";
  let lastTime = 0;

  const modes = [
    { name: "Classic", interval: 250, harder: false },
    { name: "Fast", interval: 100, harder: false },
    { name: "Precision", interval: 400, harder: true },
    { name: "Small Code", interval: 350, harder: true },
    { name: "Inverted Code", interval: 350, harder: true },
    { name: "Continuous", interval: 150, harder: true },
    { name: "Advanced Engine", interval: 200, harder: true }
  ];

  const formats = [
    "QR_CODE", "AZTEC", "DATA_MATRIX",
    "PDF_417", "UPC_A", "UPC_E",
    "EAN_8", "EAN_13", "CODE_39",
    "CODE_93", "CODE_128", "ITF",
    "CODABAR"
  ];

  function getElement(id) {
    return document.getElementById(id);
  }

  function showResult(text) {
    const output = getElement("result");

    if (output) output.textContent = text;

    if (navigator.vibrate) navigator.vibrate(60);
  }

  function setup() {
    const camera = getElement("camera");
    if (!camera) return;

    camera.innerHTML = `
      <div style="width:100%;padding:8px">
        <video id="scanner-video"
          playsinline autoplay muted
          style="width:100%;max-height:380px;object-fit:contain">
        </video>
        <div id="scanner-status" style="padding:8px">
          Camera stopped
        </div>
        <button id="scanner-start">START CAMERA</button>
        <button id="scanner-stop">STOP CAMERA</button>
        <button id="scanner-torch">TORCH</button>
      </div>
    `;

    video = getElement("scanner-video");

    getElement("scanner-start").onclick = start;
    getElement("scanner-stop").onclick = stop;
    getElement("scanner-torch").onclick = toggleTorch;

    document.querySelectorAll(".mode").forEach((button, index) => {
      button.onclick = () => selectMode(index);
    });
  }

  function selectMode(index) {
    currentMode = index;

    document.querySelectorAll(".mode").forEach((button, i) => {
      button.classList.toggle("active", i === index);
    });

    const status = getElement("scanner-status");
    if (status) status.textContent = "Selected: " + modes[index].name;

    if (active) {
      stop().then(start);
    }
  }

  async function start() {
    if (active) return;

    if (!window.ZXingBrowser || !window.ZXing) {
      showResult("ZXing library not loaded. Check internet connection.");
      return;
    }

    try {
      const hints = new Map();

      hints.set(
        ZXing.DecodeHintType.POSSIBLE_FORMATS,
        formats.map(name => ZXing.BarcodeFormat[name])
      );

      hints.set(ZXing.DecodeHintType.TRY_HARDER,
        modes[currentMode].harder);

      if (ZXing.DecodeHintType.ALSO_INVERTED !== undefined &&
          modes[currentMode].name === "Inverted Code") {
        hints.set(ZXing.DecodeHintType.ALSO_INVERTED, true);
      }

      reader = new ZXingBrowser.BrowserMultiFormatReader(
        hints,
        modes[currentMode].interval
      );

      const devices =
        await ZXingBrowser.BrowserCodeReader.listVideoInputDevices();

      const cameraId = devices.length
        ? devices[devices.length - 1].deviceId
        : undefined;

      controls = await reader.decodeFromVideoDevice(
        cameraId,
        video,
        (result, error) => {
          if (!active) return;

          if (result) {
            const value = result.getText();
            const now = Date.now();

            if (value !== lastResult || now - lastTime > 1200) {
              lastResult = value;
              lastTime = now;
              showResult(value);
            }
          }
        }
      );

      active = true;

      const status = getElement("scanner-status");
      if (status) status.textContent = "Scanning: " + modes[currentMode].name;

    } catch (error) {
      active = false;
      showResult("Camera error: " + error.message);
    }
  }

  async function stop() {
    active = false;

    if (controls) {
      controls.stop();
      controls = null;
    }

    if (video && video.srcObject) {
      video.srcObject.getTracks().forEach(track => track.stop());
      video.srcObject = null;
    }

    const status = getElement("scanner-status");
    if (status) status.textContent = "Camera stopped";
  }

  async function toggleTorch() {
    if (!video || !video.srcObject) return;

    const track = video.srcObject.getVideoTracks()[0];
    if (!track) return;

    try {
      const capabilities = track.getCapabilities();

      if (!capabilities.torch) {
        showResult("Torch not supported by this camera.");
        return;
      }

      const settings = track.getSettings();

      await track.applyConstraints({
        advanced: [{ torch: !settings.torch }]
      });
    } catch (error) {
      showResult("Torch unavailable: " + error.message);
    }
  }

  return {
    setup,
    start,
    stop,
    selectMode
  };
})();

document.addEventListener("DOMContentLoaded", () => {
  AdvancedScanner.setup();
});
