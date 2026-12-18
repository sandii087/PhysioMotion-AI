import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const migrationDirectory = new URL("../supabase/migrations/", import.meta.url);
const migrationNames = (await readdir(migrationDirectory)).filter((name) => name.endsWith(".sql")).sort();
assert.ok(migrationNames.length > 0, "expected at least one SQL migration");

const database = new PGlite();
try {
  await database.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid
      language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
  `);

  for (const migrationName of migrationNames) {
    const sql = await readFile(new URL(migrationName, migrationDirectory), "utf8");
    await database.exec(sql);
    console.log(`Applied locally in disposable PGlite: ${migrationName}`);
  }

  const tableAudit = await database.query(`
    select c.relname, c.relrowsecurity
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p')
    order by c.relname
  `);
  assert.ok(tableAudit.rows.length >= 20, "expected the application schema to include its initial tables");
  assert.ok(tableAudit.rows.every((row) => row.relrowsecurity), "every public application table must have RLS enabled");

  const ids = {
    studentA: "11111111-1111-4111-8111-111111111111",
    studentB: "22222222-2222-4222-8222-222222222222",
    admin: "33333333-3333-4333-8333-333333333333",
    publishedMovement: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    draftMovement: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    quiz: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    question: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    attemptA: "abababab-abab-4bab-8bab-abababababab",
    conversationA: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
    conversationB: "ffffffff-ffff-4fff-8fff-ffffffffffff",
  };

  await database.exec(`
    insert into auth.users (id) values
      ('${ids.studentA}'), ('${ids.studentB}'), ('${ids.admin}');
    update public.profiles set display_name = 'Student A' where id = '${ids.studentA}';
    update public.profiles set display_name = 'Student B' where id = '${ids.studentB}';
    update public.profiles set display_name = 'Content admin' where id = '${ids.admin}';
    insert into public.user_roles (user_id, role) values ('${ids.admin}', 'content_admin');
    insert into public.body_regions (slug, name, content_status) values ('upper-limb', 'Upper limb', 'published');
    insert into public.movements (id, slug, anatomical_name, short_description, category, content_status)
      values
        ('${ids.publishedMovement}', 'published-demo', 'Published demo', 'Public draft test fixture.', 'Test', 'published'),
        ('${ids.draftMovement}', 'draft-demo', 'Draft demo', 'Private content fixture.', 'Test', 'draft');
    insert into public.bookmarks (user_id, movement_id) values
      ('${ids.studentA}', '${ids.publishedMovement}'),
      ('${ids.studentB}', '${ids.publishedMovement}');
    insert into public.quizzes (id, title, content_status) values ('${ids.quiz}', 'Fixture quiz', 'published');
    insert into public.quiz_questions (id, quiz_id, prompt, question_type, options, position, content_status)
      values ('${ids.question}', '${ids.quiz}', 'Fixture question?', 'multiple_choice', '["A", "B"]', 0, 'published');
    insert into public.quiz_question_keys (question_id, answer_key)
      values ('${ids.question}', '{"correct":"A"}');
    insert into public.quiz_attempts (id, user_id, quiz_id)
      values ('${ids.attemptA}', '${ids.studentA}', '${ids.quiz}');
    insert into public.ai_conversations (id, user_id, title) values
      ('${ids.conversationA}', '${ids.studentA}', 'A conversation'),
      ('${ids.conversationB}', '${ids.studentB}', 'B conversation');
  `);
  assert.equal((await database.query("select count(*)::int as count from public.profiles")).rows[0].count, 3, "the Auth trigger creates profiles");
  assert.equal((await database.query("select count(*)::int as count from public.user_roles where role = 'student'")).rows[0].count, 3, "new accounts receive only the student role by default");

  await database.exec("set role anon;");
  const publicMovements = await database.query("select slug from public.movements order by slug");
  assert.deepEqual(publicMovements.rows.map((row) => row.slug), ["published-demo"], "anon reads published content only");
  await assert.rejects(database.query("select * from public.quiz_question_keys"), { code: "42501" });
  await database.exec("reset role;");

  await database.exec(`
    set role authenticated;
    select set_config('request.jwt.claim.sub', '${ids.studentA}', false);
  `);
  const ownBookmarks = await database.query("select user_id from public.bookmarks");
  assert.deepEqual(ownBookmarks.rows.map((row) => row.user_id), [ids.studentA], "students only read their own bookmarks");
  const privateProfiles = await database.query("select id from public.profiles order by id");
  assert.deepEqual(privateProfiles.rows.map((row) => row.id), [ids.studentA], "students only read their own profiles");
  const privateConversations = await database.query("select id from public.ai_conversations");
  assert.deepEqual(privateConversations.rows.map((row) => row.id), [ids.conversationA], "students only read their own AI conversations");
  assert.deepEqual((await database.query("select * from public.quiz_question_keys")).rows, [], "answer keys are hidden from students");
  await assert.rejects(
    database.exec(`insert into public.bookmarks (user_id, movement_id) values ('${ids.studentB}', '${ids.publishedMovement}')`),
    { code: "42501" },
    "students cannot create another user's bookmark",
  );
  await assert.rejects(
    database.exec(`insert into public.ai_messages (conversation_id, user_id, role, content) values ('${ids.conversationA}', '${ids.studentA}', 'assistant', 'forged')`),
    { code: "42501" },
    "students cannot forge assistant/tool messages",
  );
  await assert.rejects(
    database.exec(`update public.quiz_attempts set score = 100 where id = '${ids.attemptA}'`),
    { code: "42501" },
    "students cannot set their own quiz score",
  );
  await assert.rejects(
    database.exec(`insert into public.quiz_answers (attempt_id, user_id, question_id, answer_value, is_correct) values ('${ids.attemptA}', '${ids.studentA}', '${ids.question}', '"A"', true)`),
    { code: "42501" },
    "students cannot set answer correctness",
  );
  await database.exec(`update public.quiz_attempts set completed_at = now() where id = '${ids.attemptA}'`);
  await database.exec(`insert into public.quiz_answers (attempt_id, user_id, question_id, answer_value) values ('${ids.attemptA}', '${ids.studentA}', '${ids.question}', '"A"')`);
  await database.exec(`insert into public.ai_messages (conversation_id, user_id, role, content) values ('${ids.conversationA}', '${ids.studentA}', 'user', 'student message')`);
  assert.equal((await database.query("select count(*)::int as count from public.ai_messages")).rows[0].count, 1);
  assert.equal((await database.query("select is_correct from public.quiz_answers")).rows[0].is_correct, null);
  await database.exec("reset role;");

  await database.exec("set role service_role;");
  await database.exec(`update public.quiz_attempts set score = 100 where id = '${ids.attemptA}'`);
  await database.exec(`update public.quiz_answers set is_correct = true where attempt_id = '${ids.attemptA}'`);
  await database.exec("reset role;");
  assert.equal((await database.query(`select score::float8 as score from public.quiz_attempts where id = '${ids.attemptA}'`)).rows[0].score, 100);
  assert.equal((await database.query(`select is_correct from public.quiz_answers where attempt_id = '${ids.attemptA}'`)).rows[0].is_correct, true);

  await database.exec(`
    set role authenticated;
    select set_config('request.jwt.claim.sub', '${ids.admin}', false);
  `);
  const adminUpdate = await database.query(`
    update public.movements set content_status = 'approved'
    where id = '${ids.draftMovement}' returning slug
  `);
  assert.deepEqual(adminUpdate.rows.map((row) => row.slug), ["draft-demo"], "content admins can review draft movements");
  assert.equal((await database.query("select count(*)::int as count from public.quiz_question_keys")).rows[0].count, 1);
  await database.exec("reset role;");

  console.log(`Validated ${migrationNames.length} migration(s), ${tableAudit.rows.length} RLS-protected tables, and owner/admin/public access boundaries.`);
} finally {
  await database.close();
}
