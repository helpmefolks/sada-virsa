// Runs in the browser. Drawing a photo again makes it smaller, turns it the right way up
// and leaves behind anything hidden in the file, such as where it was taken.
export async function shrink(file: File) {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!picture) return null;
  const draw = async (longest: number, limit: number) => {
    const k = Math.min(1, longest / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(picture.width * k));
    canvas.height = Math.max(1, Math.round(picture.height * k));
    const pen = canvas.getContext("2d")!;
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.imageSmoothingQuality = "high";
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.86, 0.7, 0.5, 0.3]) {
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
      if (blob && blob.size <= limit) return blob;
    }
    return null;
  };
  const [large, small] = [await draw(2000, 2_900_000), await draw(480, 480_000)];
  return large && small ? { large, small } : null;
}
