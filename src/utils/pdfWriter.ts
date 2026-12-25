export interface PdfPage {
  jpeg: Uint8Array<ArrayBuffer>;
  width: number;
  height: number;
}

const A4 = {short: 595.28, long: 841.89};
const MARGIN = 24;

/** Writes a PDF with one JPEG per page: on A4 (turned to match the photo) or on a page the size of the photo. */
export function buildPdf(pages: PdfPage[], layout: 'a4' | 'fit'): Blob {
  const parts: BlobPart[] = [];
  const offsets: number[] = [];
  let length = 0;
  const write = (part: string | Uint8Array<ArrayBuffer>) => {
    const bytes = typeof part === 'string' ? new TextEncoder().encode(part) : part;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, dict: string, stream?: Uint8Array<ArrayBuffer> | string) => {
    offsets[id] = length;
    write(`${id} 0 obj\n${dict}\n`);
    if (stream !== undefined) {
      write('stream\n');
      write(stream);
      write('\nendstream\n');
    }
    write('endobj\n');
  };

  write('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);

  pages.forEach(({jpeg, width, height}, i) => {
    const id = 3 + i * 3;
    const landscape = width > height;
    // 150 dots per inch when the page follows the photo
    const pageW = layout === 'fit' ? (width * 72) / 150 : landscape ? A4.long : A4.short;
    const pageH = layout === 'fit' ? (height * 72) / 150 : landscape ? A4.short : A4.long;
    const margin = layout === 'fit' ? 0 : MARGIN;
    const scale = Math.min((pageW - margin * 2) / width, (pageH - margin * 2) / height);
    const w = width * scale;
    const h = height * scale;
    const content = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${((pageW - w) / 2).toFixed(2)} ${((pageH - h) / 2).toFixed(2)} cm /Im Do Q`;

    object(
      id,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] /Resources << /XObject << /Im ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`,
    );
    object(
      id + 1,
      `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`,
      jpeg,
    );
    object(id + 2, `<< /Length ${content.length} >>`, content);
  });

  const xref = length;
  write(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let id = 1; id < offsets.length; id++) write(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  write(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, {type: 'application/pdf'});
}
