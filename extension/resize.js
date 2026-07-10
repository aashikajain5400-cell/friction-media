const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const inputFile = process.argv[2];
const outputDir = path.join(__dirname, 'icons');

if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

async function resizeIcons() {
  console.log(`Resizing ${inputFile} to 16, 48, 128...`);
  
  await sharp(inputFile)
    .resize(16, 16)
    .png()
    .toFile(path.join(outputDir, 'icon16.png'));

  await sharp(inputFile)
    .resize(48, 48)
    .png()
    .toFile(path.join(outputDir, 'icon48.png'));

  await sharp(inputFile)
    .resize(128, 128)
    .png()
    .toFile(path.join(outputDir, 'icon128.png'));
    
  console.log('Done!');
}

resizeIcons().catch(console.error);
