// Screenshots of Drop 22 and 23 screens: spot and emergency buys, products and parts, Add stock, the register download menu.
module.exports = d => {
  const { Q } = d;
  const open = id => async h => { await h.eval(x => qbOpen(x), id); await h.wait(1600); };
  return [
    { id: 'qb-home', who: 'store', go: 'quickBuy', anchor: 'ch-17', title: 'Spot or emergency buy: the store’s view',
      hl: [['New spot purchase', 'Ask first: a senior approves it before you buy.'], ['New emergency purchase', 'Buy now; the approver is told at once and confirms it later.'],
        ['Mine', 'Your own spot and emergency buys.'], ['Quick purchases to record', 'Bills in, waiting for the store to say where each thing went.']] },
    { id: 'qb-spot-form', who: 'store', anchor: 's-17-2', title: 'Asking for a spot purchase',
      act: async h => { await h.eval(() => qbNew('spot')); await h.wait(1500); await h.eval(() => { const s = document.getElementById('qn_appr'); if (s) { const o = [...s.options].find(x => /Mohan Das|Anil Kumar/.test(x.text)) || s.options[1]; if (o) { s.value = o.value; s.dispatchEvent(new Event('change')); } } });
        await h.eval(() => { const s = document.getElementById('qn_kind'); if (s) { s.value = 'repair'; s.dispatchEvent(new Event('change')); } }); await h.wait(600);
        await h.eval(() => { const s = document.getElementById('qn_asset'); if (s) { s.value = '_other'; s.dispatchEvent(new Event('change')); } }); await h.wait(600);
        await h.fill('#qn_anote', 'Conveyor 2 drive motor');
        await h.fill('#qn_reason', 'Conveyor belt torn; loading has stopped'); await h.fill('#qn_d0', 'Conveyor belt joint kit'); await h.fill('#qn_q0', '1'); await h.fill('#qn_r0', '1800'); },
      hl: [['', 'The approver: only people senior to you are offered, your line manager first.', '#qn_appr'], ['', 'For a repair: which asset needs it, from the register or in words.', '#qn_anote'], ['', 'What it is for, and why it cannot wait for a purchase order.', '#qn_reason'],
        ['', 'Each thing: an item from the list, or not in the list and what it is.', '#qn_d0'], ['', 'The expected cost against the most a spot purchase may cost.', '#qn_tot'], ['', 'Ask for approval.', '#qn_send']] },
    { id: 'qb-emg-form', who: 'store', anchor: 's-17-3', title: 'Recording an emergency purchase on a phone', phone: true,
      act: async h => { await h.eval(() => qbNew('emergency')); await h.wait(1500); await h.eval(() => { const s = document.getElementById('qn_appr'); if (s) { const o = [...s.options].find(x => /Mohan Das|Anil Kumar/.test(x.text)) || s.options[1]; if (o) { s.value = o.value; s.dispatchEvent(new Event('change')); } } });
        await h.fill('#qn_reason', 'Water pump seal leaking into the store'); await h.fill('#qn_d0', 'Pump seal kit'); await h.fill('#qn_q0', '1'); await h.fill('#qn_r0', '1400'); },
      hl: [['', 'The approver, told at once.', '#qn_appr'], ['', 'Why it could not wait.', '#qn_reason'], ['', 'Tell the approver; then enter the bill within the hours shown.', '#qn_send']] },
    { id: 'qb-approve', who: 'gm', anchor: 's-17-3', title: 'The approver confirms an emergency purchase',
      act: Q && Q.emg ? open(Q.emg.id) : null,
      hl: [['Confirm', 'Confirm: it was needed. For a spot purchase this button is Approve, before anything is bought.'], ['Turn down', 'Turn down, with a comment (the button is grey until one is typed).']] },
    { id: 'qb-bill', who: 'pexec', anchor: 's-17-4', title: 'Entering the bill of an emergency purchase',
      act: Q && Q.emg3 ? async h => { await open(Q.emg3.id)(h); await h.fill('#qb_no', 'JT-4410'); await h.fill('#qb_shop', 'Joy Tyres'); await h.fill('#qb_phone', '9847012345'); await h.fill('#qb_r0', '850'); await h.fill('#qb_amt', '850'); } : null,
      hl: [['', 'Their bill number and date, the shop, its phone and GST number.', '#qb_no'], ['', 'Rate before GST for each line.', '#qb_r0'], ['', 'The bill total with GST.', '#qb_amt'],
        ['Photograph the bill', 'Photograph the bill, at the shop.'], ['', 'Save the bill.', '#qb_save']] },
    { id: 'qb-store', who: 'store', anchor: 's-17-5', title: 'The store records where each thing went', maxH: 2100,
      act: Q && Q.emg ? async h => { await open(Q.emg.id)(h); await h.eval(() => { ['qs_o0', 'qs_o1'].forEach((k, i) => { const e = document.getElementById(k); if (e) { e.value = i ? 'used' : 'issued'; e.dispatchEvent(new Event('change')); } }); }); await h.wait(400); } : null,
      hl: [['', 'The item it really is, or as written on the bill.', '#qs_i0'], ['', 'How it went: issued to a person, an employee asset in their name, or used up.', '#qs_o0'], ['', 'Who holds it.', '#qs_h0'],
        ['', 'Record in the store.', '#qs_save'], ['Send back to correct the bill', 'A wrong bill goes back to the buyer.']] },
    { id: 'qb-account', who: 'acct', anchor: 's-17-6', title: 'Accounts record the bill',
      act: Q && Q.emg2 ? open(Q.emg2.id) : null,
      hl: [['Record the bill in the books', 'Check the bill against its photo.'], ['Record the bill', 'Record the bill: it is owed to the buyer until repaid.'], ['Send back to correct the bill', 'A wrong bill goes back to the buyer to correct.']] },
    { id: 'products', who: 'sup', go: 'modules', anchor: 's-18-1', title: 'Modules: the Product card', maxH: 1100,
      hl: [['Full system', 'The product your company has, and the parts it holds. Only DigiTrans changes it.']] },
    { id: 'add-stock', who: 'store', go: 'addStock', anchor: 's-18-2', title: 'Add stock',
      hl: [['Add this stock', 'Within the company limit it posts at once; above it, it waits in Approvals.']] }
  ];
};
