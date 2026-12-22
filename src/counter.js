'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { PDFDocument } = require('pdf-lib');
const JSZip = require('jszip');

const IMAGES = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.heic']);

/** Page count of a file, or null when it has to be typed in by hand. */
async function countFile(file) {
  const ext = path.extname(file).toLowerCase();
  try {
    if (IMAGES.has(ext)) return 1;
    if (ext === '.pdf') {
      const doc = await PDFDocument.load(await fs.readFile(file), {
        ignoreEncryption: true,
        updateMetadata: false,
      });
      return doc.getPageCount() || null;
    }
    if (ext === '.pptx') {
      const zip = await JSZip.loadAsync(await fs.readFile(file));
      return zip.file(/^ppt\/slides\/slide\d+\.xml$/).length || null;
    }
  } catch {
    return null;
  }
  return null;
}

module.exports = { countFile };
