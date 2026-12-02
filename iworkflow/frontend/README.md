This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Working Standard

Both the queue and dashboard follow the header's VI/EN language switch, including statuses, filters, column sorting, form validation, and date/number formatting. Case titles, department names, comments, filenames, and stored history remain as entered. Shared labels are in `src/lib/i18n-working-standard.ts`.

The workspace lists each parent case once and opens the department approval table by default. Displayed case approval status is `Completed` only when all required `RelSecWS` reviews are completed; otherwise it is `In Progress`, including cancelled or missing review data. Approval completion is deliberately separate from the raw Activiti parent workflow state: all reviews can be completed while later parent workflow steps still run. Production data remains read-only. Per-department details and demo actions open only when a department is selected.

The main dashboard counts parent cases, not department review instances. Its status donut partitions cases into `In Progress` and `Completed`; these sum to the case cohort total. Overdue cases are a subset of in-progress cases, not an additional status. Case completion percentage requires all departments, even when filtering to one department. The department table and stacked department chart count related parent cases; cases may occur in multiple department rows, so row totals must not be summed. The chart displays all departments in descending case volume, with green Completed and amber In Progress segments. Its labels, totals, and segments link to the matching case list while preserving the selected period and data source.

Open `/working-standard/dashboard` from the dashboard sidebar or company dashboard chart. Open the review queue at `/working-standard` from the work sidebar, the `RelSecWS` definition, or dashboard drilldowns.

The dashboard supports rolling 3/6/12-month cohorts based on actual parent creation dates. Completion percentage, backlog, overdue, aging, and monthly charts use that same parent cohort. Lead time runs from parent creation to completion of the final department review. Parent progress includes all historical child reviews, not just recently created children. The unfiltered case workspace also exposes older parents in the snapshot. All dashboard links preserve source, period, status, and department filters; a `parent` parameter selects a case, while `review` selects a department inside it and `reviewStatus` filters cases by child-review status without changing overall case status.

- Production mode requires `IW_DATA_SOURCE=prod` on the server. `NEXT_PUBLIC_IW_DATA_SOURCE=prod` selects it by default. It reuses the existing database configuration and pgpass credentials; no credentials are sent to the browser.
- The read-only snapshot includes `RelSecWS` instances started in the last 12 months and all older unfinished instances. Counts distinguish department review instances from distinct parent process instances. Parent references use `super_process_instance_id_`; department rows use `dataLoopPath` from the parent form.
- The 2,246 figure is the fixed 2026-11-03 survey count, not the current snapshot total. A finished process is not necessarily an approval; cancelled instances are shown separately.
- Production processing remains on the existing iWorkflow system. The snapshot and attachment endpoints only read the database. As with the existing 4M preview, this is an internal preview, not a separately authenticated production portal.
- Demo mode uses fictional records saved under `iw.working-standard.v1` in browser storage, separately from production. Select the demo actor to test manager approval or assignment, staff confirmation, and manager recheck/reassignment. These transitions follow the latest production `RelSecWS` BPMN (version 12, verified 2026-11-05); each new task has a two-day deadline. There is no rejection branch in this workflow.

Run the focused checks with `npm run test:working-standard`, then `npm run lint` and `npm run build`.

## Operational Request Form

`Operational_Request_Form` is the busiest workflow: about 1,050 requests started per year, and more than 3,000 are still open. It moves goods (finished tires) between the requesting section, 3312-PIC and the Yusen finished-goods warehouse. The workspace at `/operational-request` and the dashboard at `/operational-request/dashboard` follow the same VI/EN switch, source toggle and read-only production rules as Working Standard. Shared labels are in `src/lib/i18n-operational-request.ts`.

Each request goes through 8 BPMN steps: PIC request → request approval → 3312-PIC receipt → Yusen WH receipt (warehouse confirmation required) → PIC result (total/OK/NG, NG handling) → result approval → 3312-PIC confirmation → Yusen WH confirmation. Approvers can approve, request a revision (back to the request or result step) or reject (the reject service task). Revise and reject need a comment. A request is `Cancelled` when the process ended with a delete reason, and `Rejected` when it passed through the reject service task.

- The snapshot covers requests started in the last 12 months plus all older unfinished ones (1 read-only transaction). The section comes from the request code prefix (`FI-2026-…` → `FI`). The legacy eForm button in `user_action` sets the decision (`P4M_Button_PD` approve, `P4M_Button_TC` reject, `P4M_Button_YCCS` revise). `ORF_Barcode` can be a Java-serialized `longString`. The snapshot keeps the first 40 barcode lines, so search only covers those. The detail view loads the full list from `/api/operational-request/barcodes/[id]`.
- Most of the backlog is stuck at "PIC confirms result". `Stale` means open with no task activity for more than 365 days, the same definition as the abandoned-instances report. Overdue and stale are calculated from the snapshot time.
- The dashboard cohort (3/6/12 months) drives the status donut, monthly trend, completion rate and average lead time. The KPI cards, donut and section table separate open requests into on-time and overdue, so completed + on time + overdue + rejected/cancelled always equals requests started. Backlog by step, aging, the section table's backlog column and the approver chart cover every open request regardless of start date. Links open the workspace with `source`, `status`, `stage`, `department`, `since`, `assignee` or `request` parameters.
- Demo mode stores fictional requests in `iw.operational-request.v1` in browser storage. Use the actor selector to test each step: creating and resubmitting requests, approving, revising, rejecting, receiving, and entering results. New codes continue the `<SECTION>-<year>-NNN` sequence. Step deadlines are 2 days, or 3 days for the receipt steps.

Run the focused checks with `npm run test:operational-request`, then `npm run lint` and `npm run build`.

## Request Providing Company Uniform

`Uniform_Request` handles requests to issue or exchange company uniforms and PPE (shirts, pants, cap, Jogger and Simon shoes). About 870 requests are started per year, and more than 2,200 are still open. The workspace at `/uniform-request` and the dashboard at `/uniform-request/dashboard` follow the same VI/EN switch, source toggle and read-only production rules as Working Standard. Shared labels are in `src/lib/i18n-uniform-request.ts`.

The current BPMN (v11) has up to 6 steps: requester → direct supervisor (only for the sections listed in `UNIFORM_SUPERVISOR_SECTIONS`) → section manager → GA PIC check (candidate group `iw_ga`) → GA manager → requester confirms receipt. Approvers can approve, request a revision (back to the requester) or reject. Revise and reject need a comment. Older versions also had GM and GA general manager steps. Their task keys map to the `gm` and `gaGeneral` legacy steps, which only show up in filters and charts while cases still wait there.

- The snapshot covers requests started in the last 12 months plus all older unfinished ones (1 read-only transaction). The 10 garment rows come from the eForm variables (`Re_*` returned, `New_*` issued, keeping the original typos such as `New_TShirt_Short_Siz`). Only filled rows are kept, and free-text quantities are summed when they are numeric. The legacy eForm button in `user_action` sets the decision, and missing buttons are inferred from the next step. A request is `Cancelled` when the process ended with a delete reason, and `Rejected` when it passed through the reject service task.
- Most of the backlog waits at "requester confirms receipt", and several hundred drafts at the request step were never submitted. `Stale` means open with no task activity for more than 365 days. Overdue and stale are calculated from the snapshot time.
- The dashboard cohort (3/6/12 months) drives the status donut, monthly trend, request types, item demand (rejected and cancelled requests excluded), completion rate and average lead time. Backlog by step, aging, the section table's backlog column and the approver chart cover every open request regardless of start date.
- Demo mode stores fictional requests in `iw.uniform-request.v1` in browser storage. Use the actor selector to test each step: creating and resubmitting requests, approving, revising, rejecting, GA confirmation and receipt confirmation. New codes continue the `<SECTION>-<year>-NNN` sequence. Step deadlines are 2 days.

Run the focused checks with `npm run test:uniform-request`, then `npm run lint` and `npm run build`.

## Take-out Laptop

`Laptop_Takeout` handles requests to take a laptop or important information out of the company, and the matching return. The workspace at `/laptop-takeout` and the dashboard at `/laptop-takeout/dashboard` follow the same VI/EN switch, source toggle and read-only production rules as Working Standard. Shared labels are in `src/lib/i18n-laptop-takeout.ts`.

The current BPMN (v8) has 8 steps:

1. The requester submits the form.
2. The section manager approves. Sections in `LAPTOP_LEADER_SECTIONS` use the leader (`LANH_DAO`); all others use the representative (`DAI_DIEN`).
3. IT checks the request (candidate group `iw_it`; any IT staff member can take the task).
4. The IT manager (151A) approves.
5. The laptop is out. The requester enters the return date and confirms that the devices were returned and no data was left.
6. to 8. The manager, IT and the IT manager confirm the return.

Approvers can approve, request a revision or reject; revise and reject need a comment.

- The snapshot covers every request since the process went live (read-only; a few hundred cases), so the yearly statistics are complete. The form fields come from the eForm variables (`Laptop_*`, with `_ISO8601` dates). Checkboxes are stored as 0/1. The return date falls back to `CORE#DATA` for older cases.
- **Out** means approved and waiting at step 5. **Expired, not returned** means out, and today in Vietnam time is after "Period To". **Due soon** means the last day is today or within the next 7 days (`LAPTOP_DUE_SOON_DAYS`). **Due by year end** means out, not yet expired, and "Period To" is on or before 31/12 of the current year.
- A request's year is the year it started, in Vietnam time. The dashboard period defaults to the current year; you can also pick another year or the last 3/6/12 months (`?period=2025`, `?period=m12`). In year mode, the out, backlog, aging and approver figures cover only that year's requests. In month mode they cover every open request. The workspace has a start-year filter (`?year=2026` or `?year=before-2026`).
- When the current year is selected, a year-end priority panel shows that year's backlog: expired, due by 31/12, approving, return checking, cases running into next year, and the backlog left over from earlier years. A yearly table lists started, completed, rejected/cancelled, open, out, expired and the completion rate per year. Each cell links to the filtered workspace.
- The dashboard opens with a "laptops currently out" section:
  - out, expired, due soon, within period, approving and return-checking counts
  - how long the expired cases have been overdue
  - out and expired counts per section
  - the most overdue laptops, each linking to the workspace filtered on `status=returnOverdue`
  - the due-soon list

  The rest of the dashboard follows the Uniform layout: cohort status, trend, backlog, aging, information types and methods, sections, approvers.
- Demo mode stores fictional requests in `iw.laptop-takeout.v1` in browser storage. Use the actor selector to test every step. New codes continue the `<SECTION>-<year>-NNN` sequence. Step deadlines are 2 days. Demo validation requires the Bitlocker confirmation and at least one information type and one method.

Run the focused checks with `npm run test:laptop-takeout`, then `npm run lint` and `npm run build`.

## Sign-in and navigation

- Users sign in with their Windows (AD) account over LDAPS, using the same flow as the legacy iWorkflow: bind with the service account, look up `sAMAccountName`, then bind as the user. The `DOMAIN\` prefix and the `@domain` suffix are accepted. The session is an HMAC-signed `iw_session` cookie (12 h by default).
- Login lockout: 5 failed attempts per user, or 30 per IP, within 15 minutes locks for 15 minutes. The counters live in process memory, so run a **single instance**. Every failed attempt is a real AD bind and counts toward the AD lockout policy.
- `src/proxy.ts` sends anonymous page requests to `/login` and returns 401 for anonymous API calls. In prod builds it also redirects the demo-only wireframe routes to `/`.
- The sidebar "Quy trình" tree is ordered by activity in the last `IW_ACTIVITY_MONTHS` months, using `user_action` and the Activiti task/process history:
  1. processes the user acted on, most recent first;
  2. processes the user's department acted on;
  3. everything else, collapsed under "Quy trình khác".
- Development without AD: `IW_AUTH=off IW_DEFAULT_USER=<sAMAccountName> npm run dev`. `IW_AUTH=off` is ignored in production builds.

Focused checks: `npm run test:auth`.

## Getting Started

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Configuration is read from `.env.local` (see `.env.example`).

## Deployment (official, view-only)

Step-by-step operations guide (Vietnamese) for the current Docker host: [DEPLOY.md](./DEPLOY.md). Routine deploy: `python deploy/deploy.py`. It builds locally, uploads, restarts, verifies, and rolls back automatically if verification fails.

1. Build the image. The Dockerfile bakes in `NEXT_PUBLIC_IW_DATA_SOURCE=prod` and sets `TZ=Asia/Ho_Chi_Minh`, which node-pg needs to read Activiti timestamps correctly.
   ```bash
   docker build -t iw-frontend .
   ```
2. Create a server-side env file from `.env.example`, for example `~/iw-frontend/runtime.env` (chmod 600). **Never commit it.**
   - `IW_SESSION_SECRET` (at least 32 random characters) is required.
   - `IW_DB_PASSWORD` is required.
   - LDAP settings default to the legacy `ht_tham_so` values. While the domain controller certificate is expired, set `IW_LDAP_TLS_PIN` to its SHA-256 fingerprint. After IT renews the certificate, mount the CA file and use `IW_LDAP_CA_FILE` instead.
3. Run one container:
   ```bash
   docker run -d --name iw-frontend --restart unless-stopped --dns 10.118.29.29 --env-file ~/iw-frontend/runtime.env -p 3000:3000 iw-frontend
   ```
   - `--dns` points at the domain DNS (DC VNDC0101). Without it, hosts that can't resolve `apac.bridgestone.com` fail every login and department lookup with `EAI_AGAIN`.
4. Put it behind the reverse proxy and keep port 3000 unexposed.
   - The proxy must **overwrite** `X-Forwarded-For` / `X-Real-IP`, because the login lockout uses them per IP.
   - It must set `X-Forwarded-Proto`. The cookie is marked `Secure` only when this header is `https`, so the site keeps working over plain HTTP.

   ```nginx
   location / {
     proxy_pass http://127.0.0.1:3000;
     proxy_set_header Host $host;
     proxy_set_header X-Real-IP $remote_addr;
     proxy_set_header X-Forwarded-For $remote_addr;
     proxy_set_header X-Forwarded-Proto $scheme;
   }
   ```
