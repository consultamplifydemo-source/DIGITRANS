// Screenshots for the accounts manual (anchors are the accounts manual's section ids). Run with ACC_DATA=1.
module.exports = d => {
  const A = d.A || {};
  const pick = t => async h => { await h.tap(t, 1500); };
  return [
    { id: 'a-home', who: 'acct', anchor: 'tour-home-and-the-side-menu', title: 'Home for the Accountant: the tiles of the work you may do', maxH: 1100,
      hl: [['Vouchers', 'Vouchers: entries made by hand.'], ['Supplier bills', 'Supplier bills: vendors’ bills matched with the orders.'], ['Books of account', 'Books of account: ledgers, day book, cash and bank books.'], ['GST returns', 'GST returns.']] },
    { id: 'a-coa', who: 'accMgr', go: 'coa', anchor: 's-1-1', title: 'Chart of accounts', maxH: 1300,
      hl: [['Add a group', 'Add a group under another group.'], ['Add a ledger', 'Add a ledger: code, name, group and Schedule III line.']] },
    { id: 'a-banks', who: 'accMgr', go: 'coa', anchor: 's-1-2', title: 'Bank and cash accounts on the Chart of accounts', scrollTo: 'Add a bank account', maxH: 1100,
      hl: [['Add a bank account', 'Add a bank account: its own ledger is made with it.']] },
    { id: 'a-opening', who: 'accMgr', go: 'opening', anchor: 's-1-3', title: 'Opening balances', maxH: 1200,
      hl: [['Post the opening balances', 'Post the opening balances: only the Accounts Manager sees it.']] },
    { id: 'a-vouchers', who: 'acct', go: 'vouchers', anchor: 's-5-1', title: 'Vouchers: the list',
      hl: [['New voucher', 'New voucher: journal, payment, receipt or contra.']] },
    { id: 'a-vform', who: 'acct', anchor: 's-5-1', title: 'A new journal voucher', act: async h => { await h.eval(() => vNew('journal')); await h.wait(1500); },
      hl: [['Save', 'Save: a draft with its number; someone else posts it.']] },
    { id: 'a-vview', who: 'accMgr', anchor: 's-5-2', title: 'A draft payment voucher, opened by the Accounts Manager to post', act: A.pv ? async h => { await h.eval(x => vOpen(x), A.pv.id); await h.wait(1500); } : null,
      hl: [['Post', 'Post: by someone other than the person who made it, within their limit.']] },
    { id: 'a-pbills', who: 'acct', go: 'pbills', anchor: 's-3-1', title: 'Supplier bills', hl: [['Overdue', 'Overdue: bills with something still to pay after their due date.']] },
    { id: 'a-queue', who: 'acct', go: 'queue', anchor: 's-4-3', title: 'The payment queue', hl: [['Bank file', 'Bank file: one row a vendor, in the bank’s layout.']] },
    { id: 'a-petty', who: 'acct', go: 'pettyCash', anchor: 'ch-6', title: 'Petty cash', hl: [['Set up', 'Set up: who keeps the box and its float.']] },
    { id: 'a-books', who: 'acct', go: 'books', anchor: 's-7-1', title: 'Books of account', act: pick('Show'),
      hl: [['Ledger', 'Ledger, Day book, Cash book or Bank book.'], ['Show', 'Show the entries with the running balance.']] },
    { id: 'a-statements', who: 'acct', go: 'statements', anchor: 's-7-2', title: 'Statements and ageing', hl: [['Ageing', 'Ageing: unpaid amounts by days past due.']] },
    { id: 'a-bankrecon', who: 'accMgr', go: 'bankRecon', anchor: 's-8-1', title: 'Bank reconciliation', hl: [['Bring in a statement', 'Bring in a statement downloaded from the bank.']] },
    { id: 'a-cheques', who: 'acct', go: 'cheques', anchor: 's-8-4', title: 'Cheque register', hl: [['Add a post-dated cheque', 'Add a post-dated cheque: nothing is posted until its date.']] },
    { id: 'a-gst', who: 'accMgr', go: 'gstReturns', anchor: 'ch-9', title: 'GST returns for a month', maxH: 1300, hl: [['GSTR-1', 'The tabs: GSTR-1, input credit, GSTR-3B, challans, e-invoice.']] },
    { id: 'a-tds', who: 'acct', go: 'tdsReturns', anchor: 'ch-10', title: 'TDS and TCS', hl: [['To deposit', 'The tabs: to deposit, challans, quarterly returns, kept back from us, TCS set-up.']] },
    { id: 'a-fa', who: 'acct', go: 'fixedAssets', anchor: 'ch-11', title: 'Fixed assets', hl: [['To capitalise', 'To capitalise: capital goods bought, waiting to become assets.'], ['Depreciation', 'Depreciation runs.']] },
    { id: 'a-pe', who: 'accMgr', go: 'periodEnd', anchor: 's-12-1', title: 'Month and year end', maxH: 1300, hl: [['Recurring and prepaid', 'The tabs: months, recurring and prepaid, closing stock, staff provisions, year end.'], ['Before you lock', 'Before you lock: what is still to do in that month.'], ['Lock', 'Lock the month, all of it or one area (Accounts Manager).']] },
    { id: 'a-finals', who: 'accMgr', go: 'finals', anchor: 'ch-13', title: 'Final statements', maxH: 1300,
      hl: [['Balance sheet', 'The tabs: balance sheet, profit and loss, cash flow, trial balance, notes.'], ['Excel', 'Print, or Excel of the tab on screen.']] },
    { id: 'a-budgets', who: 'accMgr', go: 'budgets', anchor: 'ch-14', title: 'Budgets', hl: [['Budget and actual', 'The tabs: budget and actual, budgets, over budget, cost centres.'], ['Excel', 'Print or Excel.']] },
    { id: 'a-verify', who: 'accMgr', go: 'verifyParties', anchor: 'ch-19', title: 'Verify', hl: [] }
  ];
};
