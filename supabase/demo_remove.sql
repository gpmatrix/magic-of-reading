-- Magic of Reading: remove the DEMO DATA made by demo_data.sql.
-- Deletes every @demo.mor.invalid account; their profiles, children, lessons, assessments,
-- plays, readings and messages go with them. Real accounts and the organizations stay.
delete from public.assessments where given_by in (select id from auth.users where email like '%@demo.mor.invalid');
delete from public.kids where owner in (select id from auth.users where email like '%@demo.mor.invalid');
delete from auth.users where email like '%@demo.mor.invalid';
select 'Demo data removed.' as done;
