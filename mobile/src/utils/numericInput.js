export function nonNegativeNumericInput(value, integerOnly = false) {
  const text = String(value);
  if (text.includes('-')) return '';

  const digitsAndSeparators = text.replace(/,/g, '.').replace(/[^\d.]/g, '');
  if (integerOnly) return digitsAndSeparators.replace(/\D/g, '');

  const [whole, ...fraction] = digitsAndSeparators.split('.');
  return fraction.length ? `${whole}.${fraction.join('')}` : whole;
}
