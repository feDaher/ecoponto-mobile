import { formatMask, MASK_MAX_DIGITS, onlyDigits, type MaskKind } from '@/core/masks';

import { TextField, type TextFieldProps } from './text-field';

export type MaskedTextFieldProps = Omit<TextFieldProps, 'value' | 'onChangeText'> & {
  mask: MaskKind;
  /** Digits only. The mask is applied just for display. */
  value: string;
  /** Receives digits only, e.g. `33984116107` for `(33) 9 8411-6107`. */
  onChangeText: (digits: string) => void;
};

/**
 * `TextField` that shows a phone/CPF/CNPJ mask while the form keeps only the
 * digits, which is what gets validated and sent to the API.
 */
export function MaskedTextField({ mask, value, onChangeText, ...props }: MaskedTextFieldProps) {
  const digits = onlyDigits(value ?? '');
  const display = formatMask(mask, digits);

  const handleChange = (text: string) => {
    let raw = onlyDigits(text);
    // Autofill/paste of "+55 33 9…": drop the country code before limiting.
    if (mask === 'phone' && raw.length > MASK_MAX_DIGITS.phone && raw.startsWith('55')) {
      raw = raw.slice(2);
    }
    let next = raw.slice(0, MASK_MAX_DIGITS[mask]);
    // Backspace over a separator ("-", ")", " ") removes no digit: drop the last
    // one, otherwise the mask would put the separator back and the field would lock.
    if (text.length < display.length && next === digits) next = digits.slice(0, -1);
    onChangeText(next);
  };

  return (
    <TextField keyboardType="number-pad" {...props} value={display} onChangeText={handleChange} />
  );
}
