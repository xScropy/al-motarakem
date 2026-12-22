const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { PDFDocument } = require('pdf-lib');
const JSZip = require('jszip');
const { countFile } = require('../src/counter');

test('counts pdf, pptx and images; asks for the rest', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'motarakem-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const write = (name, data) => {
    const file = path.join(dir, name);
    fs.writeFileSync(file, data);
    return file;
  };

  const pdf = await PDFDocument.create();
  for (let i = 0; i < 7; i++) pdf.addPage();
  assert.strictEqual(await countFile(write('محاضرة.pdf', await pdf.save())), 7);

  const zip = new JSZip();
  for (let i = 1; i <= 4; i++) zip.file(`ppt/slides/slide${i}.xml`, '<x/>');
  zip.file('ppt/slides/_rels/slide1.xml.rels', '<x/>');
  assert.strictEqual(await countFile(write('a.pptx', await zip.generateAsync({ type: 'nodebuffer' }))), 4);

  assert.strictEqual(await countFile(write('page.JPG', 'x')), 1);
  assert.strictEqual(await countFile(write('notes.docx', 'x')), null);
  assert.strictEqual(await countFile(write('broken.pdf', 'not a pdf')), null);
});
