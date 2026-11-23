/**
 * Tiện ích chuẩn hóa và tìm kiếm thông minh hỗ trợ tiếng Việt có dấu / không dấu,
 * không phân biệt khoảng trắng / dấu gạch ngang / dấu gạch dưới / ký tự phân cách,
 * và tìm kiếm theo đa từ khóa (tokenized search).
 */

export function removeVietnameseAccents(str: string): string {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, (m) => (m === 'đ' ? 'd' : 'D'));
}

export function normalizeSearchText(str: string): string {
  if (!str) return '';
  return removeVietnameseAccents(str)
    .toLowerCase()
    .replace(/[-_./\\+,@:?#!=()[\]{}|<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Kiểm tra xem query có khớp với bất kỳ trường nào trong targets không.
 * Hỗ trợ:
 * 1. Khớp chuỗi con chính xác (kể cả có dấu)
 * 2. Khớp chuỗi đã chuẩn hóa (bỏ dấu tiếng Việt, biến đổi gạch nối thành khoảng trắng)
 * 3. Khớp đa từ khóa (tất cả các từ khóa trong câu truy vấn đều xuất hiện trong mục tiêu)
 */
export function matchSearch(
  targets: (string | null | undefined)[],
  query: string
): boolean {
  if (!query || !query.trim()) return true;

  const rawCombined = targets.filter(Boolean).join(' ');
  const rawLower = rawCombined.toLowerCase();
  const qTrim = query.trim();
  const qLower = qTrim.toLowerCase();

  // 1. Khớp chuỗi con nguyên bản
  if (rawLower.includes(qLower)) {
    return true;
  }

  // 2. Khớp chuỗi con sau khi chuẩn hóa (bỏ dấu tiếng Việt & dấu phân cách)
  const normTarget = normalizeSearchText(rawCombined);
  const normQuery = normalizeSearchText(qTrim);

  if (!normQuery) return true;
  if (normTarget.includes(normQuery)) {
    return true;
  }

  // 3. Khớp đa từ khóa: tất cả các token trong query phải có mặt trong chuỗi mục tiêu
  const tokens = normQuery.split(' ').filter(Boolean);
  if (tokens.length === 0) return true;

  return tokens.every((token) => normTarget.includes(token));
}
