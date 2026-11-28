// Dates in India time, as the app keeps them: day(0) is today, day(-5) five days ago, as YYYY-MM-DD.
const IST = 19800000;
const day = n => new Date(Date.now() + IST + (n || 0) * 86400000).toISOString().slice(0, 10);
const stamp = () => new Date(Date.now() + IST).toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
const nowIst = () => new Date(Date.now() + IST).toISOString().slice(0, 16).replace('T', ' ');
module.exports = { day, stamp, nowIst };
