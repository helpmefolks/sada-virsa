// Paints the pictures in public/land again, after a change to src/lib/draw-land.ts: npx tsx scripts/paint-lands.ts
import { writeFileSync } from "node:fs";
import { landscape, landscapeDefs, vignette } from "../src/lib/draw-land";
import { type Landscape, landscapes } from "../src/lib/landscapes";

const W = 1600;
const H = 900;
for (const name of Object.keys(landscapes) as Landscape[]) {
  const defs = `<defs>${landscapeDefs}</defs>`;
  const small = vignette(name, 160, 160).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ').replace("><rect", `>${defs}<rect`);
  const hills = landscape(name, W / 2, [330, 520, 720].map((y) => ({ y, busy: [] })), 0, W);
  writeFileSync(`public/land/${name}-small.svg`, small);
  writeFileSync(
    `public/land/${name}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">${defs}<rect width="${W}" height="${H}" fill="url(#sky-${name})"/>${hills}</svg>`,
  );
}
