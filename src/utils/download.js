/**
 * Memicu unduhan berkas teks di browser (CSV, JSON, dsb.).
 *
 * @param {string} filename
 * @param {string} content
 * @param {string} [mimeType]
 */
export function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';

  document.body.appendChild(link);
  link.click();
  link.remove();

  // Beri jeda singkat agar browser sempat memulai unduhan sebelum URL dicabut.
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
