-- Magic of Reading: DEMO DATA for testing the portal.
-- Run in the Supabase SQL Editor AFTER orgs.sql. Safe to re-run: it removes the old demo data first.
-- Remove all of it any time with supabase/demo_remove.sql.
--
-- Makes, in each of the five DCU organizations (DCU AF, DCU SJ, DCU SV, DCU LH, DCU WX):
--   5 tutors, each with 10 students (250 students in all) and their families
--   every student: an approved initial assessment, a newer quarterly one, some game plays,
--   and TWO 45-minute lessons a week with their tutor, between 8:00 and 5:00
--   every tutor: Monday–Friday 8:00–5:00 hours, Friday afternoon blocked for staff training,
--   and Christmas Eve blocked as a holiday (so you can see lessons marked "off").
--
-- Demo people are sign-in accounts with NO password and an @demo.mor.invalid email,
-- so nobody can sign in as them. They are only there to fill the dashboards.

-- 1. clear old demo data (profiles, children, lessons, assessments and plays go with the accounts)
delete from public.assessments where given_by in (select id from auth.users where email like '%@demo.mor.invalid');
delete from public.kids where owner in (select id from auth.users where email like '%@demo.mor.invalid');
delete from auth.users where email like '%@demo.mor.invalid';

-- 2. make it
do $$
declare
  orgnames text[] := array['DCU AF','DCU SJ','DCU SV','DCU LH','DCU WX'];
  firsts text[] := array['Ava','Liam','Mia','Noah','Emma','Oliver','Lily','Elijah','Sophia','James','Isla','Lucas','Amelia','Mason','Harper','Ethan','Evelyn','Logan','Abigail','Jack',
                         'Ella','Levi','Aria','Owen','Chloe','Wyatt','Grace','Henry','Nora','Leo','Zoey','Caleb','Hazel','Isaac','Ruby','Eli','Violet','Asher','Stella','Miles',
                         'Ivy','Jonah','Aurora','Ezra','Willow','Sam','Penny','Theo','Quinn','Max'];
  lasts text[] := array['Allen','Baker','Carter','Davis','Evans','Foster','Garcia','Hughes','Irwin','Jensen','Keller','Lopez','Morgan','Nelson','Ortiz','Parker','Quist','Reed','Smith','Turner',
                        'Udall','Vance','Walker','Young','Zamora','Bennett','Christensen','Dalton','Ellis','Fischer','Gibson','Hansen','Ingram','Jacobs','Kimball','Larsen','Madsen','Nash','Olsen','Peterson'];
  tutors text[] := array['Ms. Adams','Mr. Brooks','Ms. Chen','Mr. Diaz','Ms. Ellison','Mr. Fox','Ms. Grant','Mr. Hale','Ms. Ito','Mr. Jordan','Ms. Knight','Mr. Lund','Ms. Moss','Mr. Nguyen','Ms. Orr',
                         'Mr. Price','Ms. Quinn','Mr. Ross','Ms. Shaw','Mr. Tate','Ms. Underwood','Mr. Voss','Ms. Webb','Mr. Xu','Ms. Yates'];
  needsets text[] := array['low,moderate,high,intensive','low,moderate','moderate,high,intensive','high,intensive','low,moderate,high'];
  grades text[] := array['K','1','1','2','2','3','3','4','5'];
  games text[] := array['match','build','swat','bingo','boom','connect','color','hunt','balloons','ships','blend','family','syllable','rhyme','spell','sentence','story','speed'];
  landwords text[] := array['the','and','a','to','said','in','he','I','of','it','was','you'];
  bench jsonb := '{"1":29,"2":72,"3":97,"4":120,"5":133}';
  o int; t int; k int; n int := 0; oid uuid; tid uuid; pid uuid; kid uuid; uid uuid;
  ln text; g text; comp int; comp2 int; wc int; wc2 int; nd text; nd2 text; slot int; d1 int; d2 int; lands jsonb; nw int;
  pass_day date := date '2026-09-08';
begin
  perform setseed(0.42);
  for o in 1..5 loop
    select id into oid from public.orgs where name = orgnames[o];
    if oid is null then insert into public.orgs(name) values (orgnames[o]) returning id into oid; end if;
    for t in 1..5 loop
      -- the tutor
      tid := gen_random_uuid();
      insert into auth.users(instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                             created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
      values ('00000000-0000-0000-0000-000000000000', tid, 'authenticated', 'authenticated',
              format('tutor.%s.%s@demo.mor.invalid', lower(replace(orgnames[o],'DCU ','')), t), '', now(), '{"provider":"email","providers":["email"]}', '{}',
              now() - interval '120 days', now(), '', '', '', '');
      update public.profiles set role = 'tutor', org_id = oid, display_name = tutors[(o-1)*5+t], last_seen_at = now() - (random()*5 || ' days')::interval where id = tid;
      insert into public.tutor_info(tutor_id, availability, blocks, needs, max_students, lesson_min, about)
      values (tid,
        '[{"d":1,"s":480,"e":1020},{"d":2,"s":480,"e":1020},{"d":3,"s":480,"e":1020},{"d":4,"s":480,"e":1020},{"d":5,"s":480,"e":1020}]',
        '[{"id":"fri-training","d":5,"s":780,"e":1020,"note":"Staff training"},{"id":"xmas-eve","date":"2026-12-24","note":"Holiday"}]',
        string_to_array(needsets[t], ','), 12, 45, 'Demo tutor. Orton-Gillingham trained.')
      on conflict (tutor_id) do update set availability = excluded.availability, blocks = excluded.blocks, needs = excluded.needs;
      for k in 0..9 loop
        n := n + 1;
        ln := lasts[1 + (n % array_length(lasts,1))];
        -- one family for each pair of brothers and sisters
        if k % 2 = 0 then
          pid := gen_random_uuid();
          insert into auth.users(instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                                 created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
          values ('00000000-0000-0000-0000-000000000000', pid, 'authenticated', 'authenticated',
                  format('family.%s@demo.mor.invalid', n), '', now(), '{"provider":"email","providers":["email"]}', '{}',
                  now() - interval '110 days', now(), '', '', '', '');
          update public.profiles set org_id = oid, display_name = 'The ' || ln || ' family', last_seen_at = now() - (random()*12 || ' days')::interval where id = pid;
        end if;
        g := grades[1 + floor(random()*array_length(grades,1))::int];
        comp := 30 + floor(random()*55)::int;            -- first assessment 30–84%
        comp2 := least(98, comp + 4 + floor(random()*14)::int);   -- three months later: better
        nd := case when comp >= 85 then 'low' when comp >= 65 then 'moderate' when comp >= 45 then 'high' else 'intensive' end;
        nd2 := case when comp2 >= 85 then 'low' when comp2 >= 65 then 'moderate' when comp2 >= 45 then 'high' else 'intensive' end;
        wc := case when bench ? g then round((bench->>g)::int * comp / 100.0)::int else round(comp / 5.0)::int end;
        wc2 := case when bench ? g then round((bench->>g)::int * comp2 / 100.0)::int else round(comp2 / 5.0)::int end;
        nw := floor(random()*13)::int;
        lands := jsonb_build_object('f', coalesce((select jsonb_object_agg(w, 1) from unnest(landwords[1:nw]) w), '{}'), 'p', '{}', 's', '{}', 'r', '{}');
        kid := gen_random_uuid();
        insert into public.kids(id, owner, name, avatar, stars, prog, org_id, tutor_id, grade, created_at, updated_at)
        values (kid, pid, firsts[1 + (n*7 % array_length(firsts,1))] || ' ' || left(ln,1) || '.',
                (array['kyle','rocky','murphy'])[1 + n % 3],
                jsonb_build_object('match', 1 + n % 3, 'build', 1 + (n+1) % 3, 'swat', 1 + (n+2) % 3),
                jsonb_build_object('plays', 10 + n % 30, 'lands', lands, 'hero', (array['kyle','rocky','murphy'])[1 + n % 3]),
                oid, tid, g, now() - interval '105 days', now() - (random()*6 || ' days')::interval);
        -- assessments: initial (approved) in September, quarterly in December
        insert into public.assessments(kid_id, kind, given_by, given_at, grade, scores, level, need, status, reviewed_at, preferences, notes)
        values (kid, 'initial', tid, timestamptz '2026-09-02 16:00' + (n || ' minutes')::interval, g,
          jsonb_build_object('composite', comp,
            'names', jsonb_build_object('score', least(26, 14 + comp/7), 'max', 26),
            'sounds', jsonb_build_object('score', least(26, 10 + comp/6), 'max', 26),
            'phon', jsonb_build_object('score', least(10, comp/10), 'max', 10),
            'sight', jsonb_build_object('score', comp/3, 'max', 50, 'pct', round(comp/100.0, 2)),
            'decode', jsonb_build_object('score', comp/6, 'max', 20),
            'fluency', jsonb_build_object('wcpm', wc, 'accuracy', 70 + comp/4, 'benchmark', bench->g),
            'comp', jsonb_build_object('score', least(4, comp/22), 'max', 4)),
          case when comp >= 60 then 'Primer' else 'Pre-Primer' end, nd, 'approved', timestamptz '2026-09-04 10:00',
          jsonb_build_object('days', case when k < 5 then '[1,3]'::jsonb else '[2,4]'::jsonb end, 'parts', '["after"]'::jsonb), 'Demo assessment.');
        insert into public.assessments(kid_id, kind, given_by, given_at, grade, scores, level, need, status, progress, notes)
        values (kid, 'quarterly', tid, timestamptz '2026-12-07 16:00' + (n || ' minutes')::interval, g,
          jsonb_build_object('composite', comp2,
            'names', jsonb_build_object('score', least(26, 14 + comp2/7), 'max', 26),
            'sounds', jsonb_build_object('score', least(26, 10 + comp2/6), 'max', 26),
            'phon', jsonb_build_object('score', least(10, comp2/10), 'max', 10),
            'sight', jsonb_build_object('score', comp2/3, 'max', 50, 'pct', round(comp2/100.0, 2)),
            'decode', jsonb_build_object('score', comp2/6, 'max', 20),
            'fluency', jsonb_build_object('wcpm', wc2, 'accuracy', 72 + comp2/4, 'benchmark', bench->g),
            'comp', jsonb_build_object('score', least(4, comp2/22), 'max', 4)),
          case when comp2 >= 60 then 'Primer' else 'Pre-Primer' end, nd2, 'submitted',
          jsonb_build_object('lessons', 24, 'reached', case when comp2 >= 60 then 'Short vowels and blends' else 'Letter sounds' end,
                             'strengths', 'Works hard and loves the games.', 'goals', 'Read more sight words without help.'), 'Demo assessment.');
        -- two 45-minute lessons a week: students 1–5 on Monday and Wednesday, 6–10 on Tuesday and Thursday,
        -- each at its own time between 8:00 and 5:00 (twelve 45-minute times a day)
        d1 := case when k < 5 then 1 else 2 end; d2 := d1 + 2;
        slot := ((k % 5) * 2 + t) % 12;
        insert into public.lessons(kid_id, tutor_id, weekday, start_min, minutes, starts_on, created_by)
        values (kid, tid, d1, 480 + slot*45, 45, pass_day, tid), (kid, tid, d2, 480 + slot*45, 45, pass_day, tid);
        -- some game plays over the last eight weeks
        insert into public.plays(kid_id, game, stars, words, level, played_at)
        select kid, games[1 + floor(random()*array_length(games,1))::int], 1 + floor(random()*3)::int, 4 + floor(random()*12)::int, 'pp',
               now() - (random()*56 || ' days')::interval
        from generate_series(1, 8 + floor(random()*30)::int);
      end loop;
    end loop;
  end loop;
  raise notice 'Demo data: % students made.', n;
end $$;

select o.name as organization,
       (select count(*) from public.profiles p where p.org_id = o.id and p.role = 'tutor' and p.email like '%@demo.mor.invalid') as tutors,
       (select count(*) from public.kids k join public.profiles p on p.id = k.owner where k.org_id = o.id and p.email like '%@demo.mor.invalid') as students,
       (select count(*) from public.lessons l join public.kids k on k.id = l.kid_id where k.org_id = o.id and l.active) as lessons_a_week
from public.orgs o where o.name like 'DCU %' order by o.name;
