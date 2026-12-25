import { useEffect, useRef, useState } from "react";
import { BarcodeFormat, BrowserMultiFormatReader } from "@zxing/browser";
import type { IScannerControls } from "@zxing/browser";
import { Camera, Square } from "lucide-react";
import { ActionButton, CopyIconButton, ErrorPanel, PaneHeader, footerClass } from "./ToolControls";

interface ScanResult {
  text: string;
  format: string;
}

const FORMAT_NAMES: Record<number, string> = {
  [BarcodeFormat.AZTEC]: "Aztec",
  [BarcodeFormat.CODABAR]: "Codabar",
  [BarcodeFormat.CODE_39]: "Code 39",
  [BarcodeFormat.CODE_93]: "Code 93",
  [BarcodeFormat.CODE_128]: "Code 128",
  [BarcodeFormat.DATA_MATRIX]: "Data Matrix",
  [BarcodeFormat.EAN_8]: "EAN-8",
  [BarcodeFormat.EAN_13]: "EAN-13",
  [BarcodeFormat.ITF]: "ITF",
  [BarcodeFormat.MAXICODE]: "MaxiCode",
  [BarcodeFormat.PDF_417]: "PDF417",
  [BarcodeFormat.QR_CODE]: "QR Code",
  [BarcodeFormat.RSS_14]: "RSS-14",
  [BarcodeFormat.RSS_EXPANDED]: "RSS Expanded",
  [BarcodeFormat.UPC_A]: "UPC-A",
  [BarcodeFormat.UPC_E]: "UPC-E",
  [BarcodeFormat.UPC_EAN_EXTENSION]: "UPC/EAN extension",
};

export function BarcodeScanner() {
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [history, setHistory] = useState<ScanResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);

  const stopTracks = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  const stop = () => {
    try {
      controlsRef.current?.stop();
    } catch {
      // The scanner may already be stopped.
    }
    controlsRef.current = null;
    stopTracks();
    setScanning(false);
  };

  useEffect(() => () => {
    try {
      controlsRef.current?.stop();
    } catch {
      // Ignore cleanup errors.
    }
    stopTracks();
  }, []);

  const start = async () => {
    setError(null);
    setResult(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This browser cannot use the camera here. Use a recent browser and open the site over HTTPS or localhost.");
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setScanning(true);
      const reader = new BrowserMultiFormatReader();
      readerRef.current = reader;
      const controls = await reader.decodeFromStream(stream, video, (detected, _scanError, scanControls) => {
        if (!detected) return;
        const format = FORMAT_NAMES[detected.getBarcodeFormat()] ?? "Unknown format";
        const text = detected.getText();
        try {
          scanControls.stop();
        } catch {
          // Ignore stop errors.
        }
        controlsRef.current = null;
        stopTracks();
        setScanning(false);
        setResult({ text, format });
        setHistory((old) => [{ text, format }, ...old].slice(0, 8));
      });
      controlsRef.current = controls;
      void video.play().catch(() => undefined);
    } catch (err) {
      stopTracks();
      setScanning(false);
      const name = (err as { name?: string } | null)?.name;
      if (name === "NotAllowedError" || name === "SecurityError") {
        setError("Camera access was blocked. Allow camera access in the browser address bar, then press Start camera.");
      } else if (name === "NotFoundError" || name === "OverconstrainedError") {
        setError("No camera was found on this device.");
      } else if (name === "NotReadableError") {
        setError("The camera is busy in another app. Close that app and try again.");
      } else {
        setError(err instanceof Error ? err.message : "The camera could not start.");
      }
    }
  };

  const info = result ? `Format: ${result.format}\nValue: ${result.text}` : "";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {scanning ? (
          <ActionButton onClick={stop} title="Stop the camera">
            <Square className="h-3.5 w-3.5" /> Stop camera
          </ActionButton>
        ) : (
          <ActionButton onClick={() => { void start(); }} title="Start the camera and scan">
            <Camera className="h-3.5 w-3.5" /> Start camera
          </ActionButton>
        )}
        <ActionButton onClick={() => { setResult(null); setHistory([]); setError(null); }} disabled={!result && history.length === 0} className="ml-auto">
          Clear results
        </ActionButton>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Camera">
            <CopyIconButton text={scanning ? "Scanning with the camera" : info} title="Copy scan info" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
            <div className={`overflow-hidden rounded-lg bg-black ${scanning ? "block" : "hidden"}`}>
              <video ref={videoRef} muted playsInline className="max-h-72 w-full object-contain" />
            </div>
            {scanning ? (
              <p className="mt-3 text-center font-mono text-[11px] text-white/60">
                Point the camera at a QR code or barcode. Keep it inside the frame.
              </p>
            ) : (
              <>
                <p className="font-mono text-xs leading-relaxed text-white/35">
                  Press “Start camera” and hold a QR code or barcode in front of the camera. The scan reads in your
                  browser. No image leaves your device.
                </p>
                <p className="mt-4 text-xs leading-relaxed text-white/40">
                  The camera needs your permission. On phones and laptops, the rear camera is used when available.
                  Supported codes: QR, EAN-8/13, UPC-A/E, Code 39/93/128, Codabar, ITF, PDF417, Aztec and Data Matrix.
                </p>
              </>
            )}
            {history.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Recent scans</p>
                <div className="grid gap-2">
                  {history.map((item, index) => (
                    <button
                      key={`${item.text}-${index}`}
                      type="button"
                      onClick={() => setResult(item)}
                      className="overflow-hidden rounded-lg border border-white/[.08] bg-white/[0.02] px-3 py-2 text-left font-mono text-[11px] text-white/70 transition hover:border-white/25"
                    >
                      <span className="block truncate">{item.text}</span>
                      <span className="text-[10px] text-white/35">{item.format}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div>
          <PaneHeader label="Result">
            <CopyIconButton text={result?.text ?? ""} title="Copy result" />
          </PaneHeader>
          {error ? (
            <div className="h-72 md:h-96">
              <ErrorPanel message={error} height="h-full" />
            </div>
          ) : (
            <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
              {!result ? (
                <div className="flex h-full items-center justify-center">
                  <p className="font-mono text-xs text-white/25">The scanned text appears here.</p>
                </div>
              ) : (
                <>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Format</p>
                  <p className="mb-4 font-mono text-sm text-white/85">{result.format}</p>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Text</p>
                  <p className="select-text break-all rounded-xl border border-white/[.08] bg-white/[0.02] px-4 py-3 font-mono text-xs leading-relaxed text-white/90">
                    {result.text}
                  </p>
                  <p className="mt-4 text-xs leading-relaxed text-white/40">
                    Press “Start camera” to scan another code.
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <p className={footerClass}>Camera frames stay on your device · Runs in your browser</p>
    </div>
  );
}
