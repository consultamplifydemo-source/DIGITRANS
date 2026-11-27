# Drop 13.2: tasks and projects (X5), messages and announcements (X8)

Started 26 Nov 2026 on "start the tasks and communication build". These are the choices made; Amplify Consulting can change any of them.

## Why
X8 is on by default in all 50 profiles and has no screens. X5 is on by default in services profiles. `wf.task` was in the dictionary and never used.

## Approaches looked at
1. Use the notices for everything: rejected, a notice cannot be answered, given to someone or finished.
2. Link to WhatsApp groups only: rejected, the talk would not stay with the order it is about and would leave with the person.
3. **Chosen:** small tasks, messages and announcements of our own, each of which can be tied to a record.

## Tasks and projects (X5)
- A task: what, who, by when, urgent or not, a checklist, files, notes. It can be about a record (an order, a lead, a bill, a party ...).
- Open, in progress, waiting (with the reason), to check, done, cancelled. "Check before it is closed": done by the person, closed by the giver.
- Anyone may give a task to anyone who works in the company. The person can pass it on with a reason. Only the giver (or the project lead) changes or cancels it.
- Repeats: daily, weekly, monthly, every quarter, every year. The next one is made when this one is done, so undone ones do not pile up.
- Seen by: the person, the giver, those told (watchers), the project's people, the person's line manager, and the owner and GM (`wf.task.view_all`). A task given to oneself outside a project is private.
- Project: a name, a lead, people, dates, its tasks and how much is done. Milestones and billing stay with module PRJ, timesheets with TMS.
- One notice a night: due today, late, waiting to be checked.

## Messages and announcements (X8)
- Messages: to one person, to a group, or about a record. New ones are counted on Home. The open conversation looks again every 60 seconds while it is in front; it is not instant (Apps Script limits).
- A conversation about a record is open to everyone who may see that record; the screen says so. The others are seen only by the people in them. What is written is not copied into the edit log (it shows as ***), and the owner cannot read other people's messages. It is, like all data, in the company's Google account.
- A message can be taken back for 15 minutes. A message can be made into a task.
- Announcements: to everyone, departments, roles or chosen people, until a day; "read and understood" when asked. Who has read and who has not. Owner, GM and HR make them.
- Files up to 5 MB (PDF, photo) in Drive: documents > work.
- The DigiTrans account is not in any list.

## Not in 13.2
Push or e-mail for each message, calls, reactions, calendar, meetings, dependencies between tasks, Gantt charts, messages to customers or vendors from here.
