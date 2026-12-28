const sharp = require("sharp");
const fs = require("fs");
const path = require("path");

const folder = path.join(__dirname, "public", "dishes");

async function compress() {
  const files = fs.readdirSync(folder)
    .filter(f => /\.(jpg|jpeg)$/i.test(f));

  for (const file of files) {
    const input = path.join(folder, file);
    const temp = input + ".tmp.jpg";
    const originalSize = fs.statSync(input).size;

    try {
      let quality = 70;
      let width = 1000;

      for (let i = 0; i < 6; i++) {
        await sharp(input)
          .rotate()
          .resize({ width, withoutEnlargement: true })
          .jpeg({ quality, mozjpeg: true })
          .toFile(temp);

        if (fs.statSync(temp).size < 500000) break;

        quality -= 5;
        width = Math.max(600, width - 100);
      }

      const newSize = fs.statSync(temp).size;

      if (newSize > 0 && newSize < originalSize) {
        fs.renameSync(temp, input);
      } else {
        fs.unlinkSync(temp);
      }

      console.log(
        `${file} | ${(originalSize / 1024).toFixed(0)} KB -> ${(fs.statSync(input).size / 1024).toFixed(0)} KB`
      );
    } catch (err) {
      if (fs.existsSync(temp)) fs.unlinkSync(temp);
      console.log(`ERROR: ${file}`, err.message);
    }
  }
}

compress();
