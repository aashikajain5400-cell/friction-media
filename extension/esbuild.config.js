/**
 * ============================================================
 * esbuild.config.js — Doom Scrolling Detox
 * ============================================================
 * Bundles background.js, content.js, and popup.js into /dist
 * so that the Supabase SDK is inlined and CSP-safe.
 *
 * Usage:
 *   npm run build          → one-shot build
 *   npm run build -- --watch → watch mode for development
 * ============================================================
 */

const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

// ---------- helpers ----------
const isWatch = process.argv.includes('--watch');

// Copy static files (manifest.json, popup.html, icons) to dist
function copyStaticFiles() {
  const distDir = path.resolve(__dirname, 'dist');
  if (!fs.existsSync(distDir)) fs.mkdirSync(distDir, { recursive: true });

  // Copy manifest.json
  fs.copyFileSync(
    path.resolve(__dirname, 'manifest.json'),
    path.resolve(distDir, 'manifest.json')
  );

  // Copy popup.html
  fs.copyFileSync(
    path.resolve(__dirname, 'src/popup/popup.html'),
    path.resolve(distDir, 'popup.html')
  );

  // Copy icons directory if it exists
  const iconsDir = path.resolve(__dirname, 'icons');
  const distIconsDir = path.resolve(distDir, 'icons');
  if (fs.existsSync(iconsDir)) {
    if (!fs.existsSync(distIconsDir)) fs.mkdirSync(distIconsDir, { recursive: true });
    fs.readdirSync(iconsDir).forEach((file) => {
      fs.copyFileSync(path.resolve(iconsDir, file), path.resolve(distIconsDir, file));
    });
  }

  console.log('✅ Static files copied to /dist');
}

// ---------- build config ----------
const sharedConfig = {
  bundle: true,
  minify: false,        // keep readable for debugging
  sourcemap: false,     // disable for extension compatibility
  target: ['chrome110'],
  format: 'iife',       // immediately-invoked function expression (no import/export)
  define: {
    'process.env.NODE_ENV': '"production"',
  },
};

async function build() {
  try {
    // 1. Bundle background service worker
    await esbuild.build({
      ...sharedConfig,
      entryPoints: ['src/background/background.js'],
      outfile: 'dist/background.js',
    });
    console.log('✅ background.js bundled');

    // 2. Bundle content script
    await esbuild.build({
      ...sharedConfig,
      entryPoints: ['src/content/content.js'],
      outfile: 'dist/content.js',
    });
    console.log('✅ content.js bundled');

    // 3. Bundle popup script
    await esbuild.build({
      ...sharedConfig,
      entryPoints: ['src/popup/popup.js'],
      outfile: 'dist/popup.js',
    });
    console.log('✅ popup.js bundled');

    // 4. Copy static assets
    copyStaticFiles();

    console.log('\n🚀 Build complete! Load /dist as unpacked extension in Chrome.\n');
  } catch (err) {
    console.error('❌ Build failed:', err);
    process.exit(1);
  }
}

build();
