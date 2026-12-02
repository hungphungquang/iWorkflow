// "Recent activity" per process for the sidebar: the latest time the signed-in user — or anyone in their AD department —
// started a request, was assigned / completed a task, or pressed an action button (user_action) in the last N months.

import { PROCESSES, processIdByKey, type ActivityMap, type ProcessActivity } from "../processes";
import { getPool } from "./prod-4m";

const MONTHS = Math.max(1, Number(process.env.IW_ACTIVITY_MONTHS ?? 12));
const TTL = 5 * 60_000;
const cache = new Map<string, { at: number; value: ActivityMap }>();

type Row = { key: string; mine: Date | null; mine_n: number; dept: Date | null; dept_n: number };

export async function getProcessActivity(userId: string, colleagues: string[]): Promise<ActivityMap> {
  const me = userId.toLowerCase();
  const users = [...new Set([me, ...colleagues.map((c) => c.toLowerCase())])];
  const cacheKey = `${me}|${users.length}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < TTL) return hit.value;

  const keys = PROCESSES.flatMap((p) => p.keys);
  // Activiti columns are "timestamp without time zone" in Vietnam local time, while the DB session TimeZone is not +07
  // (Etc/GMT+7 = UTC-7), so convert them explicitly before mixing with user_action's timestamptz.
  const { rows } = await getPool().query<Row>(
    `with u as (select unnest($1::text[]) as id),
     acts as (
       select ua.procinst_id as proc, ua.action_date as at, lower(ua.user_name) as who
         from user_action ua where lower(ua.user_name) in (select id from u) and ua.action_date >= now() - make_interval(months => $4)
       union all
       select t.proc_inst_id_, coalesce(t.end_time_, t.start_time_) at time zone 'Asia/Ho_Chi_Minh', lower(t.assignee_)
         from act_hi_taskinst t where lower(t.assignee_) in (select id from u)
          and t.start_time_ >= (now() - make_interval(months => $4)) at time zone 'Asia/Ho_Chi_Minh'
       union all
       select p.id_, p.start_time_ at time zone 'Asia/Ho_Chi_Minh', lower(p.start_user_id_)
         from act_hi_procinst p where lower(p.start_user_id_) in (select id from u)
          and p.start_time_ >= (now() - make_interval(months => $4)) at time zone 'Asia/Ho_Chi_Minh'
     )
     select d.key_ as key, max(a.at) filter (where a.who = $2) as mine, count(*) filter (where a.who = $2)::int as mine_n,
            max(a.at) filter (where a.who <> $2) as dept, count(*) filter (where a.who <> $2)::int as dept_n
       from acts a join act_hi_procinst p on p.id_ = a.proc join act_re_procdef d on d.id_ = p.proc_def_id_
      where d.key_ = any($3::text[]) group by d.key_`,
    [users, me, keys, MONTHS],
  );

  const value: ActivityMap = {};
  const later = (a: string | undefined, b: Date | null) => (b && (!a || b.toISOString() > a) ? b.toISOString() : a);
  for (const r of rows) {
    const id = processIdByKey(r.key);
    if (!id) continue;
    const cur: ProcessActivity = value[id] ?? { mineCount: 0, deptCount: 0 };
    value[id] = { mine: later(cur.mine, r.mine), dept: later(cur.dept, r.dept), mineCount: cur.mineCount + r.mine_n, deptCount: cur.deptCount + r.dept_n };
  }
  cache.set(cacheKey, { at: Date.now(), value });
  return value;
}
