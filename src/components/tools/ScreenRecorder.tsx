import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Play, Square } from "lucide-react";
import { downloadBlob, formatBytes } from "./mediaHelpers";
import { ActionButton, CopyIconButton, ErrorPanel, OptionButton, PaneHeader, accentOf, footerClass } from "./ToolControls";

interface Format {
  mime: string;
  label: string;
  ext: string;
}

interface RecordingResult {
  url: string;
  blob: Blob;
  mime: string;
  ext: string;
  seconds: number;
}

const CANDIDATES: Format[] = [
  { mime: "video/webm;codecs=vp9,opus", label: "WebM (VP9 + audio)", ext: "webm" },
  { mime: "video/webm;codecs=vp8,opus", label: "WebM (VP8 + audio)", ext: "webm" },
  { mime: "video/webm", label: "WebM", ext: "webm" },
  { mime: "video/mp4", label: "MP4", ext: "mp4" },
];

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function ScreenRecorder({ themeColor }: { themeColor?: string }) {
  const accent = accentOf(themeColor);
  const formats = useMemo(() => {
    if (typeof MediaRecorder === "undefined") return [];
    const supported = CANDIDATES.filter((item) => MediaRecorder.isTypeSupported(item.mime));
    return supported.length > 0 ? supported : [{ mime: "", label: "Browser default", ext: "webm" }];
  }, []);
  const canCapture = typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getDisplayMedia) && typeof MediaRecorder !== "undefined";

  const [formatIndex, setFormatIndex] = useState(0);
  const [includeAudio, setIncludeAudio] = useState(true);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<RecordingResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startedRef = useRef(0);
  const resultRef = useRef<RecordingResult | null>(null);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => () => {
    clearTimer();
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.onstop = null;
      recorder.stop();
    }
    stopStream();
    if (resultRef.current) URL.revokeObjectURL(resultRef.current.url);
  }, []);

  const selectedFormat = formats[formatIndex] ?? formats[0];

  const start = async () => {
    setError(null);
    if (!canCapture) {
      setError("This browser cannot record the screen. Use a recent desktop Chrome, Edge, Firefox or Safari, and open the site over HTTPS or localhost.");
      return;
    }
    if (!selectedFormat) return;
    if (resultRef.current) {
      URL.revokeObjectURL(resultRef.current.url);
      resultRef.current = null;
      setResult(null);
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: includeAudio });
      streamRef.current = stream;
      const options: MediaRecorderOptions = selectedFormat.mime ? { mimeType: selectedFormat.mime } : {};
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, options);
      } catch {
        recorder = new MediaRecorder(stream);
      }
      recorderRef.current = recorder;
      chunksRef.current = [];
      let seconds = 0;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        clearTimer();
        const mime = recorder.mimeType || selectedFormat.mime || "video/webm";
        const ext = mime.includes("mp4") ? "mp4" : "webm";
        const blob = new Blob(chunksRef.current, { type: mime });
        const next: RecordingResult = {
          url: URL.createObjectURL(blob),
          blob,
          mime,
          ext,
          seconds: Math.max(1, Math.round((Date.now() - startedRef.current) / 1000)),
        };
        if (resultRef.current) URL.revokeObjectURL(resultRef.current.url);
        resultRef.current = next;
        setResult(next);
        stopStream();
        recorderRef.current = null;
        setRecording(false);
      };
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        if (recorder.state !== "inactive") recorder.stop();
      });

      recorder.start(1000);
      startedRef.current = Date.now();
      setElapsed(0);
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        seconds = Math.round((Date.now() - startedRef.current) / 1000);
        setElapsed(seconds);
      }, 500);
    } catch (err) {
      stopStream();
      const name = (err as { name?: string } | null)?.name;
      if (name === "NotAllowedError" || name === "AbortError") {
        setError("Screen sharing was cancelled or blocked. Press Start and pick a screen, window or tab.");
      } else if (name === "NotFoundError") {
        setError("No screen or window is available to share.");
      } else if (name === "NotReadableError") {
        setError("The screen could not be read. Close other screen-sharing apps and try again.");
      } else {
        setError(err instanceof Error ? err.message : "The screen could not start recording.");
      }
    }
  };

  const stop = () => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  };

  const settings = [
    `Format: ${selectedFormat?.label ?? "not supported"}`,
    `Audio: ${includeAudio ? "yes (if the browser allows)" : "no"}`,
    `Status: ${recording ? `recording ${formatClock(elapsed)}` : result ? "ready" : "idle"}`,
  ].join("\n");

  const info = result
    ? [`File: screen-recording.${result.ext}`, `Type: ${result.mime}`, `Size: ${formatBytes(result.blob.size)}`, `Length: ${formatClock(result.seconds)}`].join("\n")
    : "";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {recording ? (
          <ActionButton onClick={stop} title="Stop recording">
            <Square className="h-3.5 w-3.5" /> Stop recording
          </ActionButton>
        ) : (
          <ActionButton onClick={() => { void start(); }} title="Start recording" disabled={!canCapture}>
            <Play className="h-3.5 w-3.5" /> Start recording
          </ActionButton>
        )}
        {recording && (
          <span className="inline-flex items-center gap-2 font-mono text-xs text-rose-200">
            <span className="h-2 w-2 animate-pulse rounded-full bg-rose-400" /> {formatClock(elapsed)}
          </span>
        )}
        <ActionButton
          onClick={() => { if (result) downloadBlob(result.blob, `screen-recording.${result.ext}`); }}
          disabled={!result || recording}
          className="ml-auto"
          title="Download the recording"
        >
          <Download className="h-3.5 w-3.5" /> Download
        </ActionButton>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <PaneHeader label="Settings">
            <CopyIconButton text={settings} title="Copy settings" />
          </PaneHeader>
          <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-5 md:h-96">
            {!canCapture && (
              <p className="mb-4 text-xs leading-relaxed text-rose-300">
                This browser does not offer screen capture. Use a recent desktop browser over HTTPS or localhost.
              </p>
            )}
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[.16em] text-white/40">Format</p>
            <div className="mb-5 flex flex-wrap gap-2">
              {formats.map((item, index) => (
                <OptionButton key={item.label} active={formatIndex === index} accent={accent} onClick={() => { if (!recording) setFormatIndex(index); }}>
                  {item.label}
                </OptionButton>
              ))}
            </div>
            <label className="mb-5 flex items-center gap-2 text-xs text-white/70">
              <input
                type="checkbox"
                checked={includeAudio}
                disabled={recording}
                onChange={(event) => setIncludeAudio(event.target.checked)}
                style={{ accentColor: accent }}
              />
              Include audio (tab sound or system sound, if the browser allows)
            </label>
            <p className="text-xs leading-relaxed text-white/40">
              Press Start recording, then pick a screen, window or tab in the browser dialog. Press Stop recording or
              use the browser bar to end. The recording stays on your device.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-white/40">
              Recording works best on desktop browsers. Mobile browsers usually do not allow screen capture.
            </p>
          </div>
        </div>

        <div>
          <PaneHeader label="Preview and recording">
            <CopyIconButton text={info} title="Copy recording info" />
          </PaneHeader>
          {error ? (
            <div className="h-72 md:h-96">
              <ErrorPanel message={error} height="h-full" />
            </div>
          ) : (
            <div className="h-72 overflow-auto rounded-xl border border-white/10 bg-black/40 p-4 md:h-96">
              {recording && (
                <>
                  <div className="flex min-h-40 items-center justify-center overflow-hidden rounded-lg bg-black">
                    <video
                      ref={(el) => {
                        videoRef.current = el;
                        if (el && streamRef.current) {
                          el.srcObject = streamRef.current;
                          void el.play().catch(() => undefined);
                        }
                      }}
                      muted
                      playsInline
                      autoPlay
                      className="max-h-56 w-full object-contain"
                    />
                  </div>
                  <p className="mt-3 font-mono text-[11px] text-white/60">Recording {formatClock(elapsed)} · use Stop recording to finish.</p>
                </>
              )}
              {!recording && !result && (
                <div className="flex h-full items-center justify-center">
                  <p className="font-mono text-xs leading-relaxed text-white/35">
                    Press “Start recording” to record a screen, window or tab. The recording appears here.
                  </p>
                </div>
              )}
              {!recording && result && (
                <>
                  <div className="flex min-h-40 items-center justify-center overflow-hidden rounded-lg bg-black p-2">
                    <video src={result.url} controls playsInline className="max-h-56 w-full object-contain" />
                  </div>
                  <p className="mt-4 whitespace-pre-line font-mono text-[11px] leading-relaxed text-white/65">{info}</p>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <p className={footerClass}>Recordings never leave your device · Screen capture needs your permission</p>
    </div>
  );
}
