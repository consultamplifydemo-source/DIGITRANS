# Drop 24: buttons the server refuses (button crawl)

Made by `node tests/sim/buttoncrawl.js drop4.js drop5.js drop51.js drop52.js drop6.js drop23.js --md` on 2026-12-09.
Each data set was crawled as the DigiTrans account and one person of every role it has; every live button on every tile, tab and the first records of each list was tapped with saves in check mode.

## Refused and not explained

None.


## Refusals that stay, and why

| Screen | Button | Action | Code | Server says | Who | Why it stays |
| --- | --- | --- | --- | --- | --- | --- |
| quick_buy [qbt_bills] › qbOpen('aba1b0cb-9bb5-4684-aaa | Record the bill | quick.account | posting | Nothing to post | digitrans.admin, biju23@demo.in, mini23@demo.in, ravi23@demo.in, prakash23@demo.in | Test data only: drop23.js writes a bare quick purchase (QP/T/3: no lines, no amount) straight into the tab to test another path. No screen can make one; a real bill always has lines. |

## Found in the first run (9 Dec 2026) and hidden

The first run over the same six data sets listed 13 buttons the server refused. Each is now hidden (or greyed with its reason) under the condition the server checks:

| Screen | Button | Who saw it | Server's check | Now |
| --- | --- | --- | --- | --- |
| Expense bills, Vouchers | New expense bill, New voucher | owner, GM (post only) | `vouchers.lookups` needs `fin.voucher.create` | shown only with that right (`me.may`, `ME_RIGHTS_` in Api.gs) |
| Items › an item | Save | Sales manager (price list only) | `items.save` needs `mdm.item.edit` (or the tax right) | shown with `canEdit` or `canTax`, no longer with `canPrice` alone |
| Items | Change prices › See the new prices | anyone who keeps prices, nothing typed | the % must be between −50 and +100, not 0 | grey until a % is typed (`data-needs`) |
| Payroll | Tax declaration tab | Accounts, GM | `pay.taxList` needs `hr.tax_declaration.verify` | tab only with `pay.home` `can.taxList` |
| Team attendance | Today, Leave, Register, Roster tabs | people with the tile but nobody in their scope (no employees yet, or only requests to decide), the DigiTrans account | each refuses an empty scope | tabs from `dtTeamTabs_` (sent by `att.team` and `att.requests`); Requests always |
| Parties › a party, Items › an item | Move to archive | people who edit parties or items | `ARCHIVE_UNITS[...].ready`: dues, open orders, stock | greyed with the server's own reason (`archiveWhy` from `parties.get` and `items.get`) |
| Lab samples | Dispatch note | owner (sees the list, neither draws nor reports) | `lab.note` needs `purchase.lab_sample.edit` or `.report` | only with `canCollect` or `canReport` |
| Vendors › a vendor | Active | Purchase head and the DigiTrans account | the party must be verified, and the reviewer never activates | not among the steps sent (`steps` in `vendors.get`) |
| Employees › an employee | Leave › Balances | System administrator | `leave.employee` needs `hr.leave_ledger.view` or `.adjust` | the Leave card only with `canLeave` from `employees.get` |
