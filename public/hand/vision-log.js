// MediaPipe loads this script just before initializing each WASM module.
// TFLite writes this success notice to stderr. Keep other diagnostics intact.
self.Module ??= {};
self.Module.printErr = (message) => {
  if (message === "INFO: Created TensorFlow Lite XNNPACK delegate for CPU.") {
    console.info(message);
  } else {
    console.error(message);
  }
};
