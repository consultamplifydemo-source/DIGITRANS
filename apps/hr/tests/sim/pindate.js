// The day a test runs as. A test written around fixed dates (drop82: a last working day of 31 December 2026, still to come) requires
// this before lib.js, so it gives the same answer whatever the day on the computer. The clock goes on ticking from the pinned time.
//   require('./pindate.js')('2026-11-14T10:00');   // a day and time in India
module.exports = function pinDate(at) {
  const Real = Date, shift = new Real(at + ':00+05:30').getTime() - Real.now();
  if (isNaN(shift)) throw new Error('pinDate: not a day and time: ' + at);
  global.Date = class Pinned extends Real {
    constructor(...a) { if (a.length) super(...a); else super(Real.now() + shift); }
    static now() { return Real.now() + shift; }
    static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; }
  };
};
