// Handlebars helpers used by the views

const numberFormat = (digits) =>
  new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

module.exports = {
  // Format a number with thousands separators, e.g. 1234567 -> "1,234,567"
  num(value, digits) {
    if (value === null || value === undefined) return '';
    return numberFormat(typeof digits === 'number' ? digits : 0).format(Number(value));
  },
  // The data stores Rmax/Rpeak in GFlop/s; show them in TFlop/s
  tflops(gflops) {
    if (gflops === null || gflops === undefined) return '';
    return numberFormat(1).format(Number(gflops) / 1000);
  },
  // 201806 -> "2018-06"
  ym(value) {
    const v = Number(value);
    return `${Math.floor(v / 100)}-${String(v % 100).padStart(2, '0')}`;
  },
  // Equality test, e.g. {{#if (eq a b)}}
  eq(a, b) {
    return String(a) === String(b);
  },
  // Width (0-100) of a bar in a simple CSS bar chart
  percent(value, max) {
    if (!max) return 0;
    return Math.max(1, Math.round((Number(value) / Number(max)) * 100));
  },
};