// The manufacturing data pack: Kerala Steelcraft Industries (made up), built through the app's own actions.
// npm run scenarios -- packs/manufacturing --target sim
const parts = ['./01-setup.js', './02-masters.js', './04-buying.js', './03-production.js', './05-selling.js', './06-accounts.js', './07-people.js'];
const steps = [];
parts.forEach(p => { try { steps.push(...require(p)); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND' || !String(e.message).includes(p.slice(2))) throw e; } });
module.exports = {
  title: 'Manufacturing data pack: Kerala Steelcraft Industries',
  story: 'A made-up steel furniture and storage maker near Kochi is set up and run for about three weeks through the same actions people use on the screens: masters and opening balances, production with bills of material, buying with graded receiving checks, selling with approvals and credit control, accounts and people. Every name and number is invented.',
  steps
};
