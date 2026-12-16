const sharp = require("sharp");
require("./brand.cjs");
sharp(
  Buffer.from(
    `<svg width="1080" height="1920"><rect width="1080" height="1920" fill="#070707"/><circle cx="760" cy="1410" r="252" fill="#e3ff00"/><path fill="#343434" d="M0 1250L260 1370 490 1330 830 1460 1080 1350V1920H0Z"/><path fill="#e3ff00" d="M0 1460L350 1510 840 1460 1080 1490V1920H0Z"/><path fill="#fffbed" d="M0 1550L780 1510 1080 1530V1920H0Z"/></svg>`,
  ),
)
  .png()
  .toFile("public/story.png");
