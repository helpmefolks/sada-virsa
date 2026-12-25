// Packs the tree into plain files that open without a server, for “Save as website”. Runs before `npm run dev` and `npm run build`.
// It has nobody’s families in it. Those are added when someone saves one (site.ts).
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { build, type Plugin } from "esbuild";

const OUT = ".saved-site";
const KEPT = "node_modules/.cache/saved-site-fonts.css";

// The same fonts as in src/app/layout.tsx, written into the styles, since some browsers refuse font files next to a page in a folder
const fonts = { "--font-body": ["Laila", "400;500;600;700"], "--font-display": ["Yatra One", "400"], "--font-body-pa": ["Mukta Mahee", "400;500;600;700"], "--font-display-pa": ["Baloo Paaji 2", "600"], "--font-hand": ["Kalam", "400"] };
const letters = ["latin", "latin-ext", "devanagari", "gurmukhi"];
async function fetched(url: string) {
  // Google sends the small kind of font file only to browsers it knows
  const answer = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36" } });
  if (!answer.ok) throw new Error(`Could not fetch ${url}: ${answer.status}`);
  return Buffer.from(await answer.arrayBuffer());
}
async function fontStyles() {
  if (existsSync(KEPT)) return readFileSync(KEPT, "utf8");
  const query = Object.values(fonts).map(([name, weights]) => `family=${name.replaceAll(" ", "+")}:wght@${weights}`).join("&");
  const css = (await fetched(`https://fonts.googleapis.com/css2?${query}&display=swap`)).toString();
  const faces = [...css.matchAll(/\/\* ([\w-]+) \*\/\s*(@font-face \{[^}]+\})/g)].filter(([, letter]) => letters.includes(letter));
  if (!faces.length) throw new Error("Google sent no fonts that could be read.");
  const files = new Map<string, Promise<Buffer>>();
  const urlOf = (face: string) => face.match(/url\((https:[^)]+)\)/)![1];
  for (const [, , face] of faces) if (!files.has(urlOf(face))) files.set(urlOf(face), fetched(urlOf(face)));
  const whole = await Promise.all(faces.map(async ([, , face]) => face.replace(urlOf(face), `data:font/woff2;base64,${(await files.get(urlOf(face))!).toString("base64")}`)));
  const styles = [...whole, `:root { ${Object.entries(fonts).map(([key, [name]]) => `${key}: "${name}";`).join(" ")} }`].join("\n");
  mkdirSync("node_modules/.cache", { recursive: true });
  writeFileSync(KEPT, styles);
  return styles;
}

const standIns: Plugin = {
  name: "stand-ins",
  setup(on) {
    const path = resolve("src/saved/stand-ins.tsx");
    on.onResolve({ filter: /^(next\/(navigation|link)|@\/lib\/address)$/ }, () => ({ path }));
    // Nothing can be saved here, so what the forms would call does nothing, and none of the server’s code comes along
    on.onLoad({ filter: /[\\/]app[\\/].*actions\.ts$/ }, ({ path }) => ({
      contents: [...readFileSync(path, "utf8").matchAll(/^export async function (\w+)/gm)].map(([, name]) => `export const ${name} = async () => ({});`).join("\n"),
    }));
  },
};

rmSync(OUT, { recursive: true, force: true });
mkdirSync(`${OUT}/land`, { recursive: true });
const [styles] = await Promise.all([
  fontStyles(),
  build({
    entryPoints: { tree: "src/saved/start.tsx" },
    outdir: OUT,
    bundle: true,
    minify: true,
    format: "iife",
    jsx: "automatic",
    target: ["chrome111", "firefox113", "safari16.4"],
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [standIns],
    logLevel: "warning",
  }),
]);
// Pictures stand beside the page, not at the top of a site
const code = readFileSync(`${OUT}/tree.js`, "utf8").replaceAll("/land/", "site/land/").replaceAll('"/helpmefolks.svg"', '"site/helpmefolks.svg"');
writeFileSync(`${OUT}/tree.js`, code);
writeFileSync(`${OUT}/tree.css`, styles + readFileSync(`${OUT}/tree.css`, "utf8"));
cpSync("public/helpmefolks.svg", `${OUT}/helpmefolks.svg`);
for (const file of readdirSync("public/land")) if (file.endsWith("-small.svg")) cpSync(`public/land/${file}`, `${OUT}/land/${file}`);
