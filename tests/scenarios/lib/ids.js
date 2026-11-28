// Made-up identity numbers in valid formats (never real ones): PAN with the right holder letter, GSTIN with its check digit,
// Indian mobiles. Deterministic: the same seed gives the same number, so a pack run twice meets its own parties again.
const B36 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const HOLDER = { individual: 'P', proprietorship: 'P', partnership: 'F', llp: 'E', company: 'C', nbfc: 'C', government: 'G', trust_society: 'T', bank: 'C' };
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
function pan(seed, type) {
  let h = hash(seed); const L = () => { const c = AZ[h % 26]; h = Math.floor(h / 26) || hash(seed + h); return c; };
  const a = L() + L() + L(), surname = String(seed).replace(/[^A-Za-z]/g, '').toUpperCase().charAt(0) || 'Z';
  return a + (HOLDER[type] || 'C') + surname + String(1000 + hash(seed + 'n') % 9000) + L();
}
function gstCheck(g) { let s = 0; for (let i = 0; i < 14; i++) { const p = B36.indexOf(g.charAt(i)) * (i % 2 ? 2 : 1); s += Math.floor(p / 36) + p % 36; } return B36.charAt((36 - s % 36) % 36); }
function gstin(state, p) { const g = String(state).padStart(2, '0') + p + '1Z'; return g + gstCheck(g); }
const mobile = seed => '9' + String(400000000 + hash(seed + 'm') % 599999999).padStart(9, '0');
module.exports = { pan, gstin, mobile };
