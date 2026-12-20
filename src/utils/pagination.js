/**
 * Menyusun daftar nomor halaman dengan elipsis agar pagination tetap ringkas.
 * Contoh: getPageNumbers(5, 12) -> [1, 'ellipsis-start', 4, 5, 6, 'ellipsis-end', 12]
 *
 * @param {number} currentPage halaman aktif (1-based)
 * @param {number} totalPages
 * @param {number} [siblings] jumlah halaman di kiri & kanan halaman aktif
 * @returns {Array<number | 'ellipsis-start' | 'ellipsis-end'>}
 */
export function getPageNumbers(currentPage, totalPages, siblings = 1) {
  const total = Math.max(0, Math.floor(totalPages));
  if (total === 0) return [];

  const current = Math.min(Math.max(1, Math.floor(currentPage)), total);

  // Tampilkan semua nomor bila halaman sedikit.
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  const left = Math.max(2, current - siblings);
  const right = Math.min(total - 1, current + siblings);
  const pages = [1];

  if (left > 2) {
    pages.push(left === 3 ? 2 : 'ellipsis-start');
  }

  for (let page = left; page <= right; page += 1) {
    if (!pages.includes(page)) pages.push(page);
  }

  if (right < total - 1) {
    pages.push(right === total - 2 ? total - 1 : 'ellipsis-end');
  }

  pages.push(total);
  return pages;
}
