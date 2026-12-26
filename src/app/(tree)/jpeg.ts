// Makes one printed page into a photo file, for photo labs that want a JPG and not a PDF.
// The page is copied into an SVG with its styles, fonts and photos inside it, drawn at print size, and saved.
const INCH = 96;

const asText = (blob: Blob) =>
  new Promise<string>((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result as string);
    reader.onerror = fail;
    reader.readAsDataURL(blob);
  });
async function fetched(url: string, options?: RequestInit) {
  const answer = await fetch(url, options);
  if (!answer.ok || answer.redirected) throw new Error(`${answer.status}`);
  return answer.blob();
}

// Photos are kept elsewhere, and a page may show them from there but not copy them, so our own server hands them over.
// Only as large as they are printed, or a big tree would be too much to draw.
async function photo(link: string, wide: number, tall: number) {
  const picture = await createImageBitmap(await fetched("/photo", { method: "POST", body: link }));
  const k = Math.min(1, Math.max(wide / picture.width, tall / picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * k);
  canvas.height = Math.round(picture.height * k);
  const pen = canvas.getContext("2d")!;
  pen.imageSmoothingQuality = "high";
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return canvas.toDataURL("image/jpeg", 0.97);
}

async function styles() {
  let css = "";
  for (const sheet of document.styleSheets)
    for (const rule of sheet.cssRules)
      css += rule.cssText.replace(/url\("?([^")]+)"?\)/g, (all, url: string) => (/^(#|data:)/.test(url) ? all : `url("${new URL(url, sheet.href ?? document.baseURI)}")`)) + "\n";
  const urls = new Set([...css.matchAll(/url\("(https?:[^"]+)"\)/g)].map((m) => m[1]));
  const inside = new Map(await Promise.all([...urls].map(async (url) => [url, await fetched(url).then(asText, () => "data:,")] as const)));
  return css.replace(/url\("(https?:[^"]+)"\)/g, (_, url: string) => `url("${inside.get(url)}")`);
}

// width and height in the page's own pixels, and how large the tree is drawn on it. missing: photos that could not be fetched.
// Labs print at 300 dots to the inch and like more. A phone may not manage a picture that large, so it gets 300.
export const jpeg = (...page: [paper: HTMLElement, width: number, height: number, scale: number]) => draw(500, ...page).catch(() => draw(300, ...page));

async function draw(dpi: number, paper: HTMLElement, width: number, height: number, scale: number) {
  const SVG = "http://www.w3.org/2000/svg";
  const size = dpi / INCH;
  const page = paper.cloneNode(true) as HTMLElement;
  let missing = 0;
  const pictures = new Map<string, Promise<string>>();
  const css = styles();
  await Promise.all(
    [...page.querySelectorAll("image, img")].map(async (el) => {
      const name = el.localName === "img" ? "src" : "href";
      const url = new URL(el.getAttribute(name)!, document.baseURI);
      if (url.protocol === "data:") return;
      if (!pictures.has(url.href)) {
        const own = url.origin === new URL(document.baseURI).origin;
        pictures.set(url.href, own ? fetched(url.href).then(asText) : photo(url.href, 82 * scale * size, 103 * scale * size));
      }
      const data = await pictures.get(url.href)!.catch(() => "");
      if (data) el.setAttribute(name, data);
      else {
        el.remove();
        missing++;
      }
    }),
  );

  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", document.documentElement.className); // the names of the fonts
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("width", String(Math.round(width * size)));
  svg.setAttribute("height", String(Math.round(height * size)));
  // Colours and shapes that the drawing uses from elsewhere on the page
  for (const defs of document.querySelectorAll("svg > defs")) if (!paper.contains(defs)) svg.append(defs.cloneNode(true));
  const holder = document.createElementNS(SVG, "foreignObject");
  holder.setAttribute("width", String(width));
  holder.setAttribute("height", String(height));
  const body = document.createElement("body");
  const style = document.createElement("style");
  style.textContent = `${await css}
    * { animation: none !important; transition: none !important; }
    .paper .knot:not(:has(.shut)) { display: none; }`;
  const around = document.createElement("div");
  around.className = paper.parentElement!.className; // what is hidden
  around.style.cssText = `display: block; --deep: ${getComputedStyle(paper).getPropertyValue("--deep")}`;
  body.style.cssText = "margin: 0; background: none";
  page.style.boxShadow = "none";
  around.append(page);
  body.append(style, around);
  holder.append(body);
  svg.append(holder);

  const drawing = new Image();
  drawing.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
  await drawing.decode();
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * size);
  canvas.height = Math.round(height * size);
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(drawing, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 1));
  if (!blob) throw new Error("Too large for this browser");
  // Browsers write 72 dots to the inch at the start of the file. Labs read the size in inches from it.
  const start = new Uint8Array(await blob.slice(0, 20).arrayBuffer());
  if (String.fromCharCode(...start.slice(6, 10)) === "JFIF") start.set([1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255], 13);
  return { file: new Blob([start, blob.slice(20)], { type: "image/jpeg" }), missing };
}
