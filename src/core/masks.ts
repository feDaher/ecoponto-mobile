/**
 * Display masks for Brazilian numbers. Visual only: forms keep and send the
 * digits (`onlyDigits`), the mask is applied when rendering the value.
 *
 * Each `format*` accepts a partial value, so it can run on every keystroke.
 */

export type MaskKind = 'phone' | 'cpf' | 'cnpj';

/** Maximum digits each mask holds; extra digits are dropped. */
export const MASK_MAX_DIGITS: Record<MaskKind, number> = {
  phone: 11,
  cpf: 11,
  cnpj: 14,
};

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/**
 * Area code + number. Mobile (9 after the area code): `(33) 9 8411-6107`.
 * Landline: `(33) 3331-1234`.
 */
export function formatPhone(value: string): string {
  const digits = onlyDigits(value).slice(0, MASK_MAX_DIGITS.phone);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;

  const areaCode = digits.slice(0, 2);
  const rest = digits.slice(2);

  if (rest[0] === '9') {
    // 9 + 4 + 4
    const first = rest.slice(0, 1);
    const middle = rest.slice(1, 5);
    const end = rest.slice(5, 9);
    let out = `(${areaCode}) ${first}`;
    if (middle) out += ` ${middle}`;
    if (end) out += `-${end}`;
    return out;
  }

  // 4 + 4
  const middle = rest.slice(0, 4);
  const end = rest.slice(4, 8);
  return end ? `(${areaCode}) ${middle}-${end}` : `(${areaCode}) ${middle}`;
}

/** `087.396.526-45`. */
export function formatCpf(value: string): string {
  const digits = onlyDigits(value).slice(0, MASK_MAX_DIGITS.cpf);
  return applyPattern(digits, [
    [3, '.'],
    [6, '.'],
    [9, '-'],
  ]);
}

/** `21.912.269/0001-97`. */
export function formatCnpj(value: string): string {
  const digits = onlyDigits(value).slice(0, MASK_MAX_DIGITS.cnpj);
  return applyPattern(digits, [
    [2, '.'],
    [5, '.'],
    [8, '/'],
    [12, '-'],
  ]);
}

export function formatMask(kind: MaskKind, value: string): string {
  switch (kind) {
    case 'phone':
      return formatPhone(value);
    case 'cpf':
      return formatCpf(value);
    case 'cnpj':
      return formatCnpj(value);
  }
}

/** Inserts each separator before the digit at its index, once that digit exists. */
function applyPattern(digits: string, separators: readonly (readonly [number, string])[]): string {
  let out = '';
  for (let i = 0; i < digits.length; i++) {
    const separator = separators.find(([index]) => index === i);
    if (separator) out += separator[1];
    out += digits[i];
  }
  return out;
}
