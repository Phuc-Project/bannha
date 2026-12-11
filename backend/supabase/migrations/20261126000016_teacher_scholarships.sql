-- Allow teachers alongside admins to manage school scholarships
drop policy if exists scholarships_insert on app.scholarships;
create policy scholarships_insert on app.scholarships for insert to authenticated
  with check (
    school_id = (select private.current_school_id())
    and (select private.has_any_role(array['admin', 'teacher']))
  );

drop policy if exists scholarships_update on app.scholarships;
create policy scholarships_update on app.scholarships for update to authenticated
  using (
    school_id = (select private.current_school_id())
    and (select private.has_any_role(array['admin', 'teacher']))
  );
