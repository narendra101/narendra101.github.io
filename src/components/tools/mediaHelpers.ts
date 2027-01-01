export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function loadImageUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The image could not be opened. Check that the file is a valid image."));
    img.src = url;
  });
}

export async function makeSampleImageFile(): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = 1000;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser cannot draw images.");
  const gradient = ctx.createLinearGradient(0, 0, 1600, 1000);
  gradient.addColorStop(0, "#ffad6c");
  gradient.addColorStop(0.5, "#f97316");
  gradient.addColorStop(1, "#3b82f6");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1600, 1000);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.arc(760, 480, 240, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#101113";
  ctx.font = "bold 90px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Sample", 760, 512);
  ctx.fillStyle = "#0f766e";
  ctx.fillRect(1180, 180, 260, 620);
  ctx.fillStyle = "#fde68a";
  ctx.beginPath();
  ctx.arc(1310, 330, 110, 0, Math.PI * 2);
  ctx.fill();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.95));
  if (!blob) throw new Error("The sample image could not be made.");
  return new File([blob], "sample-image.jpg", { type: "image/jpeg" });
}
