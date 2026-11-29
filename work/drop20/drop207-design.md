# Drop 20.7: awards, campaigns and spot bonuses — design

Asked on 29 Nov 2026: management runs one-off campaigns (Employee of the Month, Outstanding Performance Award…) and gives spot or
special bonuses; every win is recorded on the employee's performance and service record; experience letters list the wins. Chosen in
chat: a cash award is paid **either way, chosen for each award** — with the salary, by bank, or not in cash at all.

## Approaches considered
- A. Record only (Accounts pays outside): simplest, but tax and the books go wrong for cash awards.
- B. Always with the salary: right for tax, but no way to hand a cheque at an event or give a gift.
- **C. Either, per award (chosen)**: with the salary (on the payslip, taxed), by bank (a draft payment voucher Accounts posts; counted
  in the year's taxable salary by the next payroll), or not cash (a gift, a certificate, recognition only).

## The design
- Part of module **PRF** (Performance reviews & rewards); nothing new to switch on (*call*).
- `hr.award_campaign`: name, kind (employee_of_month, employee_of_quarter, employee_of_year, performance_award, special, other),
  period, what the winner gets (cash, gift, certificate, recognition) with a default amount, how many winners, departments (blank =
  everyone), nominations close on, announce to everyone (yes/no), status draft / open / decided / closed.
- `hr.award`: employee, campaign (blank = a spot or special award), title, citation (why), what it is (cash, gift, certificate,
  recognition), amount, how it is paid (salary, bank, none), nominated by, decided by and when, status nominated / approved /
  not_chosen / rejected / paid / cancelled, award date, payslip or voucher it was paid with, on letter (yes/no).
- Nominations: line managers for their own team and HR for anyone; a spot award is a nomination without a campaign. Rights:
  `hr.award.approve` (owner, GM) decides, never the person who nominated; HR (`hr.award.create`) runs campaigns.
- Deciding a campaign: the approver picks up to the number of winners among the nominations; the others become not chosen.
- Paying: **salary** → the next payroll run adds it to the payslip as *Awards and incentives* (gross and taxable; outside PF, ESI and
  Labour Code wages, as a bonus), and posting the run marks it paid; **bank** → a draft payment voucher Dr 5435 *Staff awards and
  incentives* / Cr bank for Accounts to post, and the amount is counted in the year's taxable salary from the next payslip; **none** →
  recorded only (a printable certificate).
- Told: the winner (and the nominator); with announce = yes, an announcement to everyone (X8) or notices.
- Records: an *Awards and recognition* card on the employee page and My profile (My awards); a reviewer sees the awards of the review
  period on the review.
- Experience letter: the template gains `{{RECOGNITION}}` ("During their service they received: Employee of the Month, March 2027;
  …") from the wins marked *on letter*; HR may untick a win before issuing; the seeded template is updated only where the company has
  not changed it.
- Ledger 5435 Staff awards and incentives, through seed step 55.

## Left to the builder
Captions, screens, the certificate's layout, the Help wording, tests.
