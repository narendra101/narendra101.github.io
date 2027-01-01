const images = new Map<string, HTMLImageElement>();

export function boardImage(data: string | undefined): HTMLImageElement | null {
  if (!data || !/^data:image\/(png|jpeg|webp);base64,/.test(data)) return null;
  const existing = images.get(data);
  if (existing) return existing.complete && existing.naturalWidth ? existing : null;
  const image = new Image();
  if (images.size >= 80) images.delete(images.keys().next().value!);
  images.set(data, image);
  image.onload = () => window.dispatchEvent(new Event("studio-board-image-ready"));
  image.src = data;
  return null;
}

export async function preloadBoardImages(data: (string | undefined)[]): Promise<void> {
  await Promise.all(data.filter((v): v is string => Boolean(v)).map((url) => {
    boardImage(url);
    const image = images.get(url);
    if (!image || image.complete) return Promise.resolve();
    return new Promise<void>((resolve, reject) => {
      image.addEventListener("load", () => resolve(), { once: true });
      image.addEventListener("error", () => reject(new Error("An image could not be loaded.")), { once: true });
    });
  }));
}

export async function imageToBoardData(file: File): Promise<{ data: string; width: number; height: number }> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Image conversion is unavailable.");
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return { data: canvas.toDataURL("image/png"), width: canvas.width, height: canvas.height };
  } finally { bitmap.close(); }
}
