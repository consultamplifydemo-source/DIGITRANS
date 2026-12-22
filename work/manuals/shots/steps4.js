// Shots added 22 Dec 2026: Home by department, the Purchase dashboard, History, asking to cancel, bank accounts, all capitals.
module.exports = d => {
  const no = k => Store.get('purchase.purchase_order', d.P[k].id).po_no;
  return [
    { id: 'home', who: 'pexec', anchor: 'tour-home-and-the-side-menu', title: 'Home: one tile for each department you work in',
      hl: [['Stock alerts', 'Banners take you straight to what needs you today.'], ['My work', 'My work: Ask to buy, Approvals, Spot or emergency buy and the other everyday tasks.', '.tile'], ['Purchase', 'Purchase opens on its dashboard; its tasks are below the cards.', '.tile'], ['Stores', 'Stores: the same, for the store.', '.tile'], ['Notices', 'Notices: what the app has told you.', '#app button'], ['Help', 'Help: opens the guide for any screen.', '#app button']] },
    { id: 'dash-purchase', who: 'pexec', anchor: 'tour-department-pages-and-their-dashboards', title: 'The Purchase page: dashboard cards first, tasks below', maxH: 1700,
      act: async h => { await h.eval(() => go('group', true, 'purchase')); await h.wait(3500); },
      hl: [['Arrange', 'Arrange: hide cards or move them up and down, for you alone.', 'button'], ['Requests to act on', 'A card: tap its name to open the screen behind it, already filtered.', 'button, h2, h3, b'], ['Late purchase orders', 'Late purchase orders: opens Purchase orders at Late.', 'button, h2, h3, b'], ['Work in', 'Work in Purchase: the department’s tasks.', 'h2, h3, b, div.sect, p, span'], ['Purchase orders', 'Tap a task to open it.', '.tile']] },
    { id: 'history', who: 'pexec', go: 'buy', anchor: 'tour-history-who-changed-this-record-and-when', title: 'History of a purchase order',
      act: async h => { await h.tap(no('gloves')); await h.wait(1500); await h.eval(() => histOpen()); await h.wait(1600); },
      open: false, hl: [['', 'The clock button in the header opens History.', 'header button[aria-label="History"]']] },
    { id: 'banks', who: 'acct', go: 'pay', anchor: 's-11-6', title: 'Bank and cash accounts, opened from Pay vendors',
      act: async h => { await h.eval(() => go('banks')); await h.wait(1500); },
      hl: [['Add', 'Add a bank or cash account.', 'button']] },
    { id: 'settings-caps', who: 'sup', go: 'settings', anchor: 's-14-1', title: 'The setting for text in capitals',
      act: async h => { await h.fill('#setq', 'typed text'); await h.eval(() => { setFind(); const s = document.querySelector('.line[data-f="text.capitals"] select'); s.value = 'all'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await h.wait(300); },
      hl: [['', 'Type “typed text” here to find it.', '#setq'], ['', 'Pick ALL CAPITALS, or Capital first letter for the usual way.', '.line[data-f="text.capitals"] select'], ['', 'A day here makes it start later; leave it empty to start now.', '.line[data-f="text.capitals"] input[type=date]'], ['Save', 'Save this one setting.', '.line[data-f="text.capitals"] button']] },
    { id: 'caps-form', who: 'prod', fresh: true, anchor: 's-14-1', title: 'With all capitals on: a request as it is typed',
      act: async h => { const T = require('../../../tests/sim/lib.js'); const st = Store.find('cfg.settings', r => r.key === 'text.capitals')[0]; global.__caps = api('settings.save', { key: 'text.capitals', version: st.version, value: 'all', from: '' }, d.T.sup); if (!global.__caps.ok) console.log('caps', JSON.stringify(global.__caps).slice(0, 300));
        await h.as('prod'); await h.go('requests'); await h.eval(() => openRequest()); await h.wait(1200); await h.p.click('#rq_reason'); await h.p.type('#rq_reason', 'Dispatch of the December orders', { delay: 15 }); await h.wait(200); },
      hl: [['', 'Typed in small letters, shown and saved in capitals.', '#rq_reason']] }
  ];
};
