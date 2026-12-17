/**
 * Turns an inline SVG into a PNG data URL at `scale`× its displayed size. Used for the image
 * PDF, whose renderer (html2canvas) draws SVG text unreliably.
 */
export async function svgToPng(svg, { width, height, scale = 3 }) {
  const clone = svg.cloneNode(true);
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const markup = new XMLSerializer().serializeToString(clone);
  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    img.decoding = 'sync';
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('Could not draw the diagram'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Size of an SVG as laid out in the preview, without the preview's zoom. */
export function displayedSize(svg, zoom = 1) {
  const rect = svg.getBoundingClientRect();
  if (rect.width && rect.height) return { width: rect.width / zoom, height: rect.height / zoom };
  const [, , w, h] = (svg.getAttribute('viewBox') || '0 0 300 150').split(/\s+/).map(Number);
  return { width: w, height: h };
}

/**
 * In the copy of the document being exported, replaces each diagram's SVG with a PNG of the
 * same size, taking sizes from the matching diagram in the live preview.
 */
export async function rasterizeDiagrams(copy, live, zoom = 1) {
  const liveSvgs = [...live.querySelectorAll('figure.diagram .diagram-render svg')];
  const copySvgs = [...copy.querySelectorAll('figure.diagram .diagram-render svg')];
  await Promise.all(copySvgs.map(async (svg, i) => {
    const size = displayedSize(liveSvgs[i] ?? svg, zoom);
    const img = document.createElement('img');
    img.alt = svg.querySelector('title')?.textContent || 'Diagram';
    img.src = await svgToPng(liveSvgs[i] ?? svg, size);
    img.style.width = `${size.width}px`;
    img.style.height = `${size.height}px`;
    svg.replaceWith(img);
  }));
}
