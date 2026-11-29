# Drop 20: people development (organisational development) — design

Approved in chat on 29 Nov 2026: build the HR practices DigiTrans lacked, for any client, not one in particular; reviews use **one engine
with two methods** (a weighted KRA scorecard, or a simple overall rating, picked in Settings). Everything else below is the builder's call
(marked *call*), made to the usual DigiTrans rules: one product, modules switched on by DigiTrans, details in Settings, few choices a
screen, three languages, every save through `Tx.run`, nothing a client can't switch off.

## Why
A small business needs more than hiring, attendance, leave and payroll: it needs to say what each job is for, judge how people did,
reward them for it, train them, plan how many people each department needs, and hear what staff think. None of that existed beyond
a "Training Coordinator" role with no screens.

## Goals
- Job descriptions and KRAs/KPIs on each designation, seen by the people who hold it.
- Reviews in cycles, scored by the engine, ending in a band and a suggested reward; a history per employee.
- A hiring request that can go department head → HR → management.
- A training calendar for the year, sessions with attendance and results, what each designation must have, each employee's history.
- A headcount and cost plan per department, with a forecast from what the system already knows, and a department head's own page.
- Feedback from staff to their department head (named or anonymous) and staff surveys.

## Non-goals (this round)
- Paying a reward through payroll by itself: the reward is recorded and payroll is told; HR changes the salary on Salary set-up as
  today (*call*: salary revisions already have approval and arrears; a second path would bypass them).
- 360° reviews by peers and customers; competency libraries; e-learning content; psychometric tests; succession planning (later).
- Predictions by statistics beyond rates from the company's own last 12 months (no machine learning).

## Anti-goals
- A small client must be able to switch a part on and use it the same day: nothing may require KRAs, programmes or plans to be set
  up first (simple method, ad hoc sessions, an empty plan filled from today's headcount).
- Anonymous feedback must not be traceable from the app: no user on the row, the edit log shows System.
- No change to anything that works today until a setting or a module is switched on.

## Modules (*call*)
| Code | Name | Holds |
| --- | --- | --- |
| C7 (existing) | HR | 20.1 job descriptions and KRAs; 20.3 the hiring route (setting) |
| PRF | Performance reviews & rewards | 20.2 |
| TRN | Training & development | 20.4 |
| WFP | Workforce planning | 20.5 (department page included) |
| FBK | Staff feedback & surveys | 20.6 |
All four new modules depend on C7, belong to D6 and are off until DigiTrans switches them on.

## 20.1 Job descriptions, KRAs and KPIs (C7)
- `mdm.designation` gains `jd_purpose`, `jd_duties` (one a line), `jd_qualification`, `jd_experience`, `jd_skills`.
- `mdm.designation_kra`: designation, `title`, `weight` (0–100), `description`, `kpis` (jsonb `[{name, target, unit, better: higher|lower}]`),
  `sort_no`, `status` active / retired. Active weights add up to 100 when there are any (*call*).
- `jd.get` / `jd.save` (right `mdm.designation.edit`); the designation form gets a Job description and KRAs card; employees see
  My job on My profile (their designation's description and KRAs); a printable job description.
- A KRA retired is kept (past reviews keep their own copy of the lines).

## 20.2 Performance reviews and rewards (PRF)
- Settings (group `reviews`): `review.method` simple | scorecard (default simple); `review.self` yes; `review.second_level` yes (the
  reviewer's own line manager agrees or changes); `review.bands` `4.5:outstanding,3.5:exceeds,2.5:meets,1.5:below,0:improve`;
  `review.increment` `outstanding:12,exceeds:9,meets:6,below:3,improve:0` (suggested %).
- `hr.review_cycle`: name, kind (annual, half_yearly, quarterly, probation), period, departments (blank = all), method (copied from the
  setting when opened), self_due, manager_due, status draft / open / closed.
- `hr.review`: cycle, employee, designation, reviewer and second reviewer (from the org chart, `dtLineManagers_`), stage
  self / manager / second / hr / done, the ratings' dates, `score`, `band`, `suggested_pct`, final `band`, `increment_pct`,
  `reward_kind` (none, increment, bonus, promotion, letter), `reward_amount`, `reward_note`, strengths, to improve, comments,
  acknowledged_at.
- `hr.review_line`: review, KRA title, weight, KPIs with targets and the actuals entered, self rating, manager rating, second rating,
  comment. Simple method, or a designation without KRAs: one line Overall, weight 100.
- Score = Σ weight × rating ÷ 100 on a 1–5 scale (the second reviewer's rating where given, else the manager's); band from the bands;
  suggested increment from the band. HR finalises (may change band and reward with a reason), the employee sees it and
  acknowledges (with a comment). Each stage's people are told; reviewer ≠ employee, nobody reviews twice.
- Tiles: Reviews (HR: cycles and everything; reviewers: the people waiting for them); My review (an employee with an open or a
  finished review). The employee page lists past reviews.

## 20.3 Hiring request in three steps (C7)
- Setting `rec.requisition_route`: `top` (today: one approval by management), `head_top`, `head_hr_top` (default `top`, so nothing
  changes until it is set). Department heads may raise requests for positions of their department.
- `hr.requisition` gains `stage` (head, hr, top) and `stage_log`. The department head stage is skipped when the raiser is the head
  or the department has none; HR = holders of `hr.requisition.create` (HR); top = `hr.requisition.approve`. Approve moves on,
  send back returns it to the raiser to change and resend, turn down ends it; the raiser is told at each step. Nobody decides their
  own request.

## 20.4 Training and development (TRN)
- `hr.training_program`: title, kind (induction, safety, skill, compliance, soft_skill, other), mode (classroom, on_the_job, online,
  external), provider, hours, skills, for designations (jsonb), mandatory, refresher months, status.
- `hr.training_session`: programme (or a title for a one-off), start and end day, time, place, trainer, capacity, cost, status
  planned / done / cancelled.
- `hr.training_attendee`: session, employee, nominated_by, status nominated / attended / absent / cancelled, score, passed,
  their rating of the session (1–5) and comment, certificate files.
- Calendar for the year by month; nominations by HR and by line managers for their own people; marking attendance and results
  closes a session; training due = mandatory programmes for the person's designation not attended (or older than the refresher).
- Each employee's history on the employee page and My profile › My training; Help.

## 20.5 Workforce planning (WFP)
- `hr.workforce_plan`: financial year, department, status draft / submitted / approved / returned, prepared_by, decided_by, note.
- `hr.workforce_plan_line`: designation, now, planned at year end, reason, monthly cost per person (default: the middle of the
  salary band), from month.
- Forecast worked out live (*call*): headcount now, vacancies, people leaving (on notice, fixed terms ending), attrition over the
  last 12 months (leavers ÷ average headcount) → expected leavers; hires needed = planned − now + expected leavers; the year's cost.
- Department page (department heads, HR, management): headcount, vacancies, open hiring requests, attendance this month, leave,
  overtime, attrition, payroll this year against the budget of the department's cost centre (X7) when there is one.
- Submitted by the department head (or HR), approved by holders of `hr.workforce_plan.approve` (owner, GM); an approved line offers
  Ask to hire for a position of that designation.

## 20.6 Staff feedback and surveys (FBK)
- `hr.feedback`: to (my department head, HR, management), kind (suggestion, concern, praise, idea), text, anonymous, giver (blank when
  anonymous), `giver_key` (a keyed hash so the giver can see replies), department, status new / seen / answered / closed, reply.
  An anonymous one is saved as the system user, so the edit log shows System.
- `hr.survey`: title, questions (jsonb `[{q, kind: rating | yes_no | text}]`), audience (everyone / departments), anonymous, open and
  close days, least answers before results show (default 5), status draft / open / closed.
- `hr.survey_answer`: survey, respondent key (one answer a person), department, answers; anonymous as the system user.
- Results: average per rating question, yes %, comments; by department only where it has the least answers.
- Feedback goes to the department head of the giver's department (`dtDeptHeads_`); management sees what is sent to management.

## Left to the builder
Exact captions, icons, screen layout, nightly reminders (review and training due dates), seed steps, the Help wording, tests.
