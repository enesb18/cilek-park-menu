import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outputDir = path.join(__dirname, "..", "public", "qr");

const url = process.env.QR_URL || "https://cilek-park-menu.vercel.app";

const qrOptions = {
  errorCorrectionLevel: "H",
  margin: 2,
  color: {
    dark: "#4A2E25",
    light: "#FAF5F0",
  },
};

const svgPath = path.join(outputDir, "cilek-park-menu-qr.svg");
const pngPath = path.join(outputDir, "cilek-park-menu-qr.png");

await mkdir(outputDir, { recursive: true });

const svg = await QRCode.toString(url, {
  ...qrOptions,
  type: "svg",
});
await writeFile(svgPath, svg, "utf8");

await QRCode.toFile(pngPath, url, {
  ...qrOptions,
  width: 2048,
});

console.log(`QR code generated for: ${url}`);
console.log(`  ${svgPath}`);
console.log(`  ${pngPath}`);
