-- Requires public.is_semester_admin(text). Subject IDs come from each Library catalog.
begin;

create table public.exam_schedule (
  id uuid primary key default gen_random_uuid(),
  semester text not null check (semester in ('101','102','201','202','301','302','401','402','501','502')),
  subject_id text not null check (btrim(subject_id) <> ''),
  exam_type text not null check (exam_type in ('midterm', 'final', 'practical')),
  exam_date date not null,
  unique (semester, subject_id, exam_type, exam_date)
);

alter table public.exam_schedule enable row level security;
revoke all on public.exam_schedule from public, anon, authenticated;
grant select, insert, update, delete on public.exam_schedule to authenticated;

create policy "Students read exam dates" on public.exam_schedule
  for select to authenticated using (true);

create policy "Semester admins manage exam dates" on public.exam_schedule
  for all to authenticated
  using (public.is_semester_admin(semester))
  with check (public.is_semester_admin(semester));

insert into public.exam_schedule (semester, subject_id, exam_type, exam_date) values
  ('401', 'med401', 'midterm', '2027-01-16'),
  ('401', 'pead401', 'midterm', '2027-01-20'),
  ('401', 'sur401', 'midterm', '2027-01-23'),
  ('401', 'obg401', 'midterm', '2027-01-27'),
  ('402', 'sur402-1', 'midterm', '2027-01-13'),
  ('402', 'med402-1', 'midterm', '2027-01-16'),
  ('402', 'ped402', 'midterm', '2027-01-20'),
  ('402', 'med402-2', 'midterm', '2027-01-23'),
  ('402', 'gyna402', 'midterm', '2027-01-27');

notify pgrst, 'reload schema';
commit;
