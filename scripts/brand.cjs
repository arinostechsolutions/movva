const fs = require("node:fs");
const sharp = require("sharp");
const mark = fs
  .readFileSync("public/movva.svg", "utf8")
  .match(/<g id="passada"[\s\S]*?<\/g>/)[0];
const svg = (view, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}">${body}</svg>\n`;
const save = (file, body) => fs.writeFileSync("public/" + file, body);
save("passada.svg", svg("0 0 296 252", mark));
const icon = (size, radius = 0) =>
  svg(
    "0 0 512 512",
    `
  <rect width="512" height="512" rx="${radius}" fill="#070707"/>
  <g transform="translate(256 256) scale(${size}) translate(-148 -126)">${mark}</g>`,
  );
const fav = icon(1.55, 104);
save("favicon.svg", fav);
const raster = (source, size) =>
  sharp(Buffer.from(source)).resize(size, size).png();
for (const n of [180, 192, 512])
  raster(icon(1.29), n).toFile("public/" + n + ".png");
raster(icon(1.03), 512).toFile("public/maskable.png");

// ICO com três resoluções para navegadores que consultam /favicon.ico.
const sizes = [16, 32, 48];
Promise.all(sizes.map((n) => raster(fav, n).toBuffer())).then((images) => {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach((image, i) => {
    const p = 6 + i * 16;
    header[p] = header[p + 1] = sizes[i];
    header.writeUInt16LE(1, p + 4);
    header.writeUInt16LE(32, p + 6);
    header.writeUInt32LE(image.length, p + 8);
    header.writeUInt32LE(offset, p + 12);
    offset += image.length;
  });
  save("favicon.ico", Buffer.concat([header, ...images]));
});

// Oito poses por ciclo. Cada par de membros alterna apoio, impulso e voo.
const legs = [
  "M143 100 251 165 234 192 165 214 201 174 139 146Z",
  "M143 110 222 175 199 255 161 267 180 190 130 154Z",
  "M143 119 179 195 148 267 108 267 136 198 120 148Z",
  "M143 110 132 194 62 263 19 268 92 177 120 135Z",
  "M164 146 98 214 1 250 35 204 74 192 143 100Z",
  "M165 144 92 216 0 183 42 163 86 174 143 110Z",
  "M148 119 193 187 117 218 48 183 137 177 120 154Z",
  "M143 110 229 159 194 205 103 218 164 170 127 148Z",
];
const arms = [
  "M130 40 180 40 224 85 294 76 241 121 209 121Z",
  "M132 50 178 50 206 111 273 100 225 147 181 142Z",
  "M149 59 193 59 175 107 240 151 180 148 130 117Z",
  "M142 50 190 50 122 107 139 153 89 127 85 95Z",
  "M130 40 180 40 155 72 75 126 51 127 104 69Z",
  "M142 50 190 50 122 107 139 153 89 127 85 95Z",
  "M149 59 193 59 175 107 240 151 180 148 130 117Z",
  "M135 50 181 50 191 107 257 126 189 149 152 127Z",
];
function limb(poses, phase) {
  const cycle = Array.from({ length: 9 }, (_, i) => poses[(i + phase) % 8]);
  return `<path d="${cycle[0]}"><animate attributeName="d" dur="0.72s" repeatCount="indefinite" values="${cycle.join(";")}"/></path>`;
}
save(
  "movva-loading.svg",
  svg(
    "-10 -6 320 288",
    `
  <style>.still{display:none}@media(prefers-reduced-motion:reduce){.run{display:none}.still{display:inline}}</style>
  <g class="still">${mark}</g>
  <g class="run" fill="#e3ff00">
    <g opacity=".68">${limb(legs, 4)}${limb(arms, 0)}</g>
    ${limb(legs, 0)}${limb(arms, 4)}
    <circle cx="223" cy="29" r="27"><animate attributeName="cy" values="29;38;48;38;29" dur="0.36s" repeatCount="indefinite"/></circle>
  </g>`,
  ),
);
