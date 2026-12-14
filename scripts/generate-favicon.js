import { readFileSync } from "fs";
import sharp from "sharp";

const svg = readFileSync("public/nethan-icon.svg");

for (const size of [32, 48, 180, 192]) {
  const name = size === 180 ? "apple-touch-icon" : `favicon-${size}`;
  await sharp(svg, { density: 432 }).resize(size, size).png().toFile(`public/${name}.png`);
}

console.log("Favicons generated.");
