# Drop 25.1: a department opens on its dashboard

Amplify (11 Dec 2026): the dashboards looked like one more button. A department must open straight onto its dashboard, and the department's work is reached from there. Not an extra feature to pick.

## Decisions (asked 11 Dec 2026)
1. **Home always shows departments.** The flat layout is retired. Retired with it: the company setting `home.grouping`, each person's Home screen switch (`layoutSwitch`, action `home.layout`), and `mdm.user.home_layout`. The column stays in the dictionary, marked not used.
2. **Production and operations is a department of its own** (group `ops`). It holds its dashboard, then Production, Material planning, Tickets and Service jobs, which leave the Stores and Sales groups. It is shown only when the person has one of them or an ops card.
3. **Management is a department** (group `mgmt`) for whoever has a Management card or one of its tiles. It holds its dashboard, then Group report, Consolidated accounts and Reporting (MIS), which leave Reports.

## Behaviour
- **Home:**
  - The top tiles stay first: Approvals and the other `g: 'top'` tiles.
  - Then one tile per department the person has.
  - A department without a dashboard (Quality, Masters, Reports, My work, Admin) that has only one tile still opens that tile straight away, as now.
  - A department with a dashboard always opens the department page.
- **Department page** (`PAGES.group`):
  - When the person has a dashboard there (`dtDashTile_(dept)`), the page is that dashboard's header, Arrange, People's dashboards, the cards and Open the full Stores dashboard, as `PAGES.dash` draws them today.
  - Under the cards: the department's function tiles, headed "Work in {department}" (caption `dash.work_in`).
  - Without a dashboard: the tiles, as now.
  - Back from a function returns to the department page.
  - A refresh keeps the department (`dt_where` with `S.grp`).
- **Dashboard tiles are no longer tiles.** `dash_sales` … `dash_mgmt` and `stores_dash` stop showing as tiles on Home, in a group or in the side menu.
  - `me` sends `dashDepts`, the groups where the person has a dashboard.
  - The rights tests stay as they are (`dtDashTile_`).
  - `stores_dash` stays reachable only through Open the full Stores dashboard and the Stock value card.
- **Group to dashboard:** a group and its dashboard share one name: sales, purchase, stores, accounts, hr, ops, mgmt.
- **Side menu (wide screens):**
  - Each department heading is a button that opens the department page, highlighted while it is open.
  - Under it, the function tiles as now, with no dashboard rows.
- **Notices and old links:**
  - `go('dash')` with a dept opens `group` with that dept.
  - `PAGES.dash` stays as an alias that redirects, so an old `dt_where` still works.
- **Help:**
  - Topics screens and getting started: the Home switch is gone; Home shows departments, and each opens its dashboard first.
  - Topic dashboards: departments open on their dashboard; there are no dashboard tiles.
  - All in three languages.

## Not changed
Widgets, rights, defaults, locks, Arrange and People's dashboards are unchanged.
