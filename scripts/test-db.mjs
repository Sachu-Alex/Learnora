// Verifies schema + seed + RLS + completion triggers using PGlite (Postgres in WASM).
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
const db = new PGlite();
const A = "00000000-0000-0000-0000-00000000000a", B = "00000000-0000-0000-0000-00000000000b";
// minimal Supabase shims
await db.exec(`
create schema auth; create schema storage;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true),'')::uuid $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint);
create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name,'/') $$;
create role authenticated; create role anon;
`);
const sql = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
await db.exec(sql("../supabase/migrations/0001_schema.sql"));
await db.exec("grant usage on schema public, auth to authenticated; grant all on all tables in schema public to authenticated; grant select on auth.users to authenticated; grant execute on all functions in schema auth to authenticated;");
await db.exec(sql("../supabase/seed.sql"));
await db.exec(sql("../supabase/seed.sql")); // idempotency
await db.exec(sql("../supabase/migrations/0001_schema.sql")); // re-runnable
let fails = 0;
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const one = async (q) => (await db.query(q)).rows[0];
ok((await one("select count(*)::int c from curriculum_topics where kind='theory'")).c === 12, "12 theory topics");
ok((await one("select count(*)::int c from curriculum_topics where kind='bridge'")).c === 4, "4 bridges");
ok((await one("select count(*)::int c from projects")).c === 5, "5 projects");
ok((await one("select count(*)::int c from project_acceptance_criteria")).c === 19, "19 acceptance criteria");
ok((await one("select count(*)::int c from learning_resources where is_reference")).c === 5, "5 reference URLs (no dupes after 2 seeds)");
ok((await one("select count(*)::int c from learning_checklist_items")).c > 80, "checklist items seeded");
await db.exec(`insert into auth.users values ('${A}','a@x.io','{}'),('${B}','b@x.io','{}')`);
ok((await one("select count(*)::int c from profiles")).c === 2, "profile trigger creates profiles");
const as = async (u, q) => { await db.exec(`set role authenticated; select set_config('request.uid','${u}',false)`); try { return await db.query(q); } finally { await db.exec("reset role"); } };
// completion trigger
const items = (await db.query("select id from learning_checklist_items where topic_id='T12' and user_id is null")).rows;
for (const it of items.slice(0, -1)) await as(A, `insert into checklist_progress(user_id,item_id,done) values ('${A}','${it.id}',true)`);
ok((await one(`select completed_at from topic_progress where user_id='${A}' and topic_id='T12'`)).completed_at === null, "topic not complete with items remaining");
await as(A, `insert into checklist_progress(user_id,item_id,done) values ('${A}','${items.at(-1).id}',true)`);
ok((await one(`select completed_at from topic_progress where user_id='${A}' and topic_id='T12'`)).completed_at !== null, "topic completes when all required items done");
await as(A, `update checklist_progress set done=false where user_id='${A}' and item_id='${items[0].id}'`);
ok((await one(`select completed_at from topic_progress where user_id='${A}' and topic_id='T12'`)).completed_at === null, "unchecking reopens topic");
// custom optional task doesn't affect completion; required custom task rejected
await as(A, `insert into learning_checklist_items(id,topic_id,user_id,title,is_required) values ('c1','T12','${A}','mine',false)`);
let rejected = false; try { await as(A, `insert into learning_checklist_items(id,topic_id,user_id,title,is_required) values ('c2','T12','${A}','mine',true)`); } catch { rejected = true; }
ok(rejected, "custom required task rejected by RLS");
// forging completion
await as(A, `insert into topic_progress(user_id,topic_id,completed_at) values ('${A}','T01',now())`);
ok((await one(`select completed_at from topic_progress where user_id='${A}' and topic_id='T01'`)).completed_at === null, "client cannot forge topic completed_at");
await as(A, `update topic_progress set completed_at=now() where user_id='${A}' and topic_id='T01'`);
ok((await one(`select completed_at from topic_progress where user_id='${A}' and topic_id='T01'`)).completed_at === null, "client cannot forge completed_at via update");
// project rule
const crit = (await db.query("select id from project_acceptance_criteria where project_id='P05' order by sort_order")).rows;
for (const c of crit.slice(0, -1)) await as(A, `insert into project_criteria_progress(user_id,criterion_id,verified,verified_at) values ('${A}','${c.id}',true,now())`);
ok((await one(`select completed_at from project_progress where user_id='${A}' and project_id='P05'`)).completed_at === null, "project not complete with unverified criteria");
await as(A, `insert into project_criteria_progress(user_id,criterion_id,verified,verified_at) values ('${A}','${crit.at(-1).id}',true,now())`);
ok((await one(`select completed_at from project_progress where user_id='${A}' and project_id='P05'`)).completed_at !== null, "project completes when all criteria verified");
// isolation
await as(A, `insert into notes(user_id,title) values ('${A}','secret')`);
ok((await as(B, "select * from notes")).rows.length === 0, "user B cannot read user A notes");
ok((await as(B, "select * from checklist_progress")).rows.length === 0, "user B cannot read A progress");
let wr = false; try { await as(B, `insert into notes(user_id,title) values ('${A}','forged')`); } catch { wr = true; }
ok(wr, "user B cannot write rows as user A");
ok((await as(A, "select * from curriculum_topics")).rows.length === 16, "curriculum readable to signed-in users");
let cw = false; try { await as(A, "update curriculum_topics set title='x'"); const r = await one("select count(*)::int c from curriculum_topics where title='x'"); cw = r.c === 0; } catch { cw = true; }
ok(cw, "curriculum not writable by users");
ok((await as(B, "select * from learning_checklist_items where user_id is not null")).rows.length === 0, "user B cannot see A custom tasks");
// one active session
await as(A, `insert into study_sessions(user_id) values ('${A}')`);
let two = false; try { await as(A, `insert into study_sessions(user_id) values ('${A}')`); } catch { two = true; }
ok(two, "only one active study session per user");
console.log(fails ? `\n${fails} FAILED` : "\nAll DB checks passed");
process.exit(fails ? 1 : 0);
