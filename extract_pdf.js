const fs = require('fs');
const zlib = require('zlib');

function ascii85decode(str) {
  str = str.replace(/\s/g, '').replace(/~>$/, '');
  const out = [];
  let i = 0;
  while (i < str.length) {
    if (str[i] === 'z') { out.push(0, 0, 0, 0); i++; continue; }
    const chunk = str.slice(i, i + 5);
    if (chunk.length < 5 && chunk.length > 0) {
      const padded = chunk.padEnd(5, 'u');
      let val = 0;
      for (let j = 0; j < 5; j++) val = val * 85 + (padded.charCodeAt(j) - 33);
      const bytes = [(val >> 24) & 0xFF, (val >> 16) & 0xFF, (val >> 8) & 0xFF, val & 0xFF];
      out.push(...bytes.slice(0, chunk.length - 1));
      i += chunk.length; break;
    }
    let val = 0;
    for (let j = 0; j < 5; j++) val = val * 85 + (str.charCodeAt(i + j) - 33);
    out.push((val >> 24) & 0xFF, (val >> 16) & 0xFF, (val >> 8) & 0xFF, val & 0xFF);
    i += 5;
  }
  return Buffer.from(out);
}

function extractPdfText(filePath) {
  const buf = fs.readFileSync(filePath);
  const STREAM_MARKER = Buffer.from('stream');
  const ENDSTREAM_MARKER = Buffer.from('endstream');

  let pos = 0;
  let allText = '';
  let pageTexts = [];
  let streamCount = 0;
  let decoded = 0;

  while (pos < buf.length) {
    // Find next "stream\n" or "stream\r\n"
    const si = buf.indexOf(STREAM_MARKER, pos);
    if (si === -1) break;

    // Make sure this is not "endstream" - check character before
    const before = si >= 3 ? buf.slice(si - 3, si).toString('ascii') : '';
    if (before.includes('end')) { pos = si + 6; continue; }

    // Find the newline after "stream"
    let dataStart = si + 6;
    if (buf[dataStart] === 0x0D && buf[dataStart + 1] === 0x0A) dataStart += 2;
    else if (buf[dataStart] === 0x0A) dataStart += 1;

    // Find "endstream"
    const ei = buf.indexOf(ENDSTREAM_MARKER, dataStart);
    if (ei === -1) { pos = si + 6; continue; }

    streamCount++;

    // Get stream bytes
    let streamEnd = ei;
    // Remove trailing \r\n or \n before endstream
    if (buf[streamEnd - 2] === 0x0D && buf[streamEnd - 1] === 0x0A) streamEnd -= 2;
    else if (buf[streamEnd - 1] === 0x0A) streamEnd -= 1;

    const streamData = buf.slice(dataStart, streamEnd);
    const sd = streamData.toString('binary').trim();

    if (sd.endsWith('~>')) {
      // ASCII85 encoded
      try {
        const rawDecoded = ascii85decode(sd);
        decoded++;
        let decompressed;
        try { decompressed = zlib.inflateRawSync(rawDecoded); }
        catch(e) { try { decompressed = zlib.inflateSync(rawDecoded); } catch(e2) { pos = ei + 9; continue; } }

        const txt = decompressed.toString('latin1');
        let pageText = '';

        // PDF text extraction: look for (text)Tj or [(text)]TJ patterns
        const re = /\(([^)\\]*(?:\\.[^)\\]*)*)\)\s*(?:Tj|'|")|(\[[\s\S]*?\])\s*TJ/g;
        let mm;
        while ((mm = re.exec(txt)) !== null) {
          if (mm[1] !== undefined) {
            pageText += mm[1]
              .replace(/\\n/g, '\n')
              .replace(/\\r/g, '')
              .replace(/\\\(/g, '(')
              .replace(/\\\)/g, ')')
              .replace(/\\\\/g, '\\')
              .replace(/\\(\d{3})/g, (_, o) => String.fromCharCode(parseInt(o, 8)));
          } else if (mm[2]) {
            // TJ array: extract strings
            const arr = mm[2].match(/\(([^)\\]*(?:\\.[^)\\]*)*)\)/g) || [];
            for (const a of arr) {
              pageText += a.slice(1, -1)
                .replace(/\\n/g, '\n').replace(/\\r/g, '')
                .replace(/\\\(/g, '(').replace(/\\\)/g, ')');
            }
          }
          pageText += ' ';
        }

        if (pageText.trim().length > 0) pageTexts.push(pageText.trim());
      } catch(e) {}
    }

    pos = ei + 9;
  }

  console.log('Streams found:', streamCount, '| Decoded:', decoded);
  console.log('\n=== DOCUMENT TEXT ===\n');
  console.log(pageTexts.join('\n\n--- PAGE ---\n\n'));
}

extractPdfText('D:/fourward/docs/FOURWARD_AI_STUDIO_COMPLETE_MANUAL.pdf');
