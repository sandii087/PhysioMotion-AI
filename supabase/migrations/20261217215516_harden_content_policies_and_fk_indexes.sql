-- Reduce redundant permissive policies on published content and add the
-- uncovered foreign-key indexes identified by the hosted database linter.
-- This changes no table data and does not alter the pre-existing rls_auto_enable function.

create schema if not exists private;
revoke all on schema private from PUBLIC, anon, authenticated, service_role;
grant usage on schema private to authenticated;

create or replace function private.is_content_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles r
    where r.user_id = (select auth.uid())
      and r.role in ('content_admin', 'administrator')
  );
$$;

revoke all on function private.is_content_admin() from PUBLIC, anon, authenticated, service_role;
grant execute on function private.is_content_admin() to authenticated;

-- Keep anonymous public-content reads separate from authenticated reads. An
-- authenticated policy combines published visibility with admin draft access,
-- avoiding duplicate permissive SELECT policies while retaining least privilege.
do $$
declare
  item record;
begin
  for item in
    select * from (values
      ('body_regions', 'content_status = ''published''', 'content admins manage body regions', 'public read published body regions'),
      ('bones', 'content_status = ''published''', 'content admins manage bones', 'public read published bones'),
      ('joints', 'content_status = ''published''', 'content admins manage joints', 'public read published joints'),
      ('muscles', 'content_status = ''published''', 'content admins manage muscles', 'public read published muscles'),
      ('movements', 'content_status = ''published''', 'content admins manage movements', 'public read published movements'),
      ('movement_synonyms', 'content_status = ''published'' and exists (select 1 from public.movements m where m.id = movement_id and m.content_status = ''published'')', 'content admins manage movement synonyms', 'public read approved movement synonyms'),
      ('movement_bones', 'content_status = ''published'' and exists (select 1 from public.movements m where m.id = movement_id and m.content_status = ''published'')', 'content admins manage movement bone links', 'public read approved movement bone links'),
      ('movement_muscles', 'content_status = ''published'' and exists (select 1 from public.movements m where m.id = movement_id and m.content_status = ''published'')', 'content admins manage movement muscle links', 'public read approved movement muscle links'),
      ('movement_sources', 'license_status = ''approved'' and exists (select 1 from public.movements m where m.id = movement_id and m.content_status = ''published'')', 'content admins manage movement sources', 'public read approved movement sources'),
      ('movement_rom_values', 'content_status = ''published'' and exists (select 1 from public.movements m where m.id = movement_id and m.content_status = ''published'') and exists (select 1 from public.movement_sources s where s.id = source_id and s.license_status = ''approved'')', 'content admins manage ROM values', 'public read sourced published ROM values'),
      ('movement_assets', 'review_status = ''approved'' and license_status = ''approved'' and exists (select 1 from public.movements m where m.id = movement_id and m.content_status = ''published'')', 'content admins manage movement assets', 'public read reviewed licensed movement assets'),
      ('quizzes', 'content_status = ''published''', 'content admins manage quizzes', 'public read published quizzes'),
      ('quiz_questions', 'content_status = ''published'' and exists (select 1 from public.quizzes q where q.id = quiz_id and q.content_status = ''published'')', 'content admins manage quiz questions', 'public read questions in published quizzes')
    ) as policies(table_name, published_predicate, old_admin_policy, old_public_policy)
  loop
    execute format('drop policy if exists %I on public.%I', item.old_admin_policy, item.table_name);
    execute format('drop policy if exists %I on public.%I', item.old_public_policy, item.table_name);

    execute format(
      'create policy %I on public.%I for select to anon using (%s)',
      'anon_read_' || item.table_name,
      item.table_name,
      item.published_predicate
    );
    execute format(
      'create policy %I on public.%I for select to authenticated using ((%s) or (select private.is_content_admin()))',
      'authenticated_read_' || item.table_name,
      item.table_name,
      item.published_predicate
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select private.is_content_admin()))',
      'admin_insert_' || item.table_name,
      item.table_name
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select private.is_content_admin())) with check ((select private.is_content_admin()))',
      'admin_update_' || item.table_name,
      item.table_name
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select private.is_content_admin()))',
      'admin_delete_' || item.table_name,
      item.table_name
    );
  end loop;
end;
$$;

-- Quiz answer keys remain private; use the hardened role helper for admin reads/writes.
drop policy if exists "content admins manage private quiz answer keys" on public.quiz_question_keys;
create policy "content admins manage private quiz answer keys"
on public.quiz_question_keys for all to authenticated
using ((select private.is_content_admin()))
with check ((select private.is_content_admin()));

-- Replace the inline admin role lookup with the same non-exposed helper.
drop policy if exists "admins review feedback" on public.feedback;
create policy "admins review feedback"
on public.feedback for update to authenticated
using ((select private.is_content_admin()) and (select auth.uid()) = user_id)
with check ((select private.is_content_admin()) and (select auth.uid()) = user_id);

-- Cover FK columns that are not leading columns in an existing primary/unique index.
create index if not exists ai_messages_conversation_user_fk_idx on public.ai_messages (conversation_id, user_id);
create index if not exists bookmarks_movement_fk_idx on public.bookmarks (movement_id);
create index if not exists feedback_movement_fk_idx on public.feedback (movement_id);
create index if not exists flashcard_reviews_flashcard_fk_idx on public.flashcard_reviews (flashcard_id);
create index if not exists flashcards_movement_fk_idx on public.flashcards (movement_id);
create index if not exists movement_assets_reviewed_by_fk_idx on public.movement_assets (reviewed_by);
create index if not exists movements_created_by_fk_idx on public.movements (created_by);
create index if not exists movements_reviewer_id_fk_idx on public.movements (reviewer_id);
create index if not exists quiz_answers_attempt_user_fk_idx on public.quiz_answers (attempt_id, user_id);
create index if not exists quiz_answers_question_fk_idx on public.quiz_answers (question_id);
create index if not exists quiz_questions_source_fk_idx on public.quiz_questions (source_id);
create index if not exists quizzes_created_by_fk_idx on public.quizzes (created_by);
create index if not exists study_tasks_movement_fk_idx on public.study_tasks (movement_id);
create index if not exists study_tasks_plan_user_fk_idx on public.study_tasks (plan_id, user_id);
