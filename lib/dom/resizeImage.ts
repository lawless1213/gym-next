/**
 * Scales an image down to fit `maxSide` and re-encodes it as WebP, so catalog images stay small for users on mobile
 * data. Images already within the limit are re-encoded too (phone photos are often several MB). Falls back to the
 * original file if the browser can't decode or encode it.
 */
export async function resizeImage(file: File, maxSide = 1200, quality = 0.85): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
    return blob && blob.type === "image/webp" ? blob : file;
  } catch {
    return file;
  }
}
