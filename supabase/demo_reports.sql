-- Magic of Reading: DEMO REPORTS. A year of made-up assessments for every demo student, with a summary report for each.
-- Run in the Supabase SQL Editor AFTER demo_data.sql and reports.sql. Safe to re-run.
-- (If demo_data.sql is run again later, run this again after it.)
--
-- Touches only students whose family account is @demo.mor.invalid. Real students are never changed, and an assessment
-- that a real person gave to a demo student is kept. Each demo student gets:
--   an initial assessment (December 2025) with results part by part, then a quarterly one in March, June,
--   September and December 2026, with staff notes and recommendations in every report.
-- Most students grow steadily; some dip over the summer, some level off, and a few have a quarter with a part left out.
-- Remove everything with demo_remove.sql.

do $$
declare
  k record; q int; i int; j int; n int := 0; r float; v float; b float; has_plan boolean;
  dates timestamptz[] := array['2025-12-08 16:00+00','2026-03-09 16:00+00','2026-06-01 16:00+00','2026-09-14 16:00+00','2026-12-07 16:00+00']::timestamptz[];
  bench jsonb := '{"1":29,"2":72,"3":97,"4":120,"5":133,"6":146,"7":146,"8":150,"9+":150}';
  skill text[] := array['names','sounds','phon','sight','decode','comp','fluency'];
  off float[] := array[.24,.13,-.02,.02,-.09,.10,-.05];     -- letter names come first, decoding last
  weight float[] := array[.1,.15,.15,.15,.15,.1,.2];
  own float[]; val float[]; pattern int; base float; grow float; ability float; g text; nl int;
  nameitems text[] := string_to_array('S a M t I f D r O g L h U c N b K v E w J p Y x Q z',' ');
  sounditems text[] := string_to_array('m s a t p i f o d n c e h l u g r b k v w j y x q z',' ');
  lv text[] := array['Pre-Primer','Primer','First Grade','Second Grade','Third Grade'];
  lvwords text[] := array['the and look come said here play where little funny','they want there what went please under black good saw','could once know thank every again were walk think from','because which always would their those write does around very','together laugh myself eight carry bring only shall better light'];
  realw text[] := string_to_array('sat pig mud hop web ship frog lunch stamp cake',' ');
  madew text[] := string_to_array('lat vog mip zub hev shom blit grap chun bame',' ');
  sk text[] := array['Syllable Segmentation','Syllable Deletion','Initial Sounds','Final Sounds','Blending Sounds','Sound Addition','Segmenting Words','Sound Deletion','Substitution','Rhyming','Produce a Rhyme'];
  skmax int[] := array[10,10,10,10,14,10,10,10,10,10,12];
  skoff float[] := array[.18,-.02,.22,.12,.06,-.04,-.06,-.14,-.2,.1,.02];
  scale text[] := array['no concept','mild understanding','needs improvement','mastery'];
  pg text[] := array['MOR 1','MOR 2','MOR 3','MOR 4','MOR 5']; pgmax int[] := array[47,14,26,17,12];
  nw text[] := array['Short Vowels','Digraphs & Blends','Long Vowels','Other Vowels','Multisyllabic Words'];
  sw text[] := array['MOR 1','MOR 2','MOR 3']; swmax int[] := array[48,46,68];
  o jsonb; levels jsonb; missed jsonb; dd jsonb; arr jsonb; s int; m int; tot int; tmax int; ex int; exmax int; best text; w float; wsum float; comp int; prevcomp int; firstcomp int;
  wc int; er int; bm int; nd text; aid uuid; prefs jsonb; mor int; les int; weak text; strong text; lo float; hi float; prevlo text; hasmor boolean;
  reached text; strengths text; goals text; note text; rec text; skname jsonb := '{"names":"letter names","sounds":"letter sounds","phon":"sound skills","sight":"sight words","decode":"decoding","comp":"understanding","fluency":"reading speed"}';
  praise text[] := array['Works hard and stays with a word until it makes sense.','Came ready to every lesson and likes choosing the review game.','Reads with more expression and stops to fix mistakes.','Is proud of reading aloud and asks for one more page.','Uses finger tapping without a reminder now.'];
  recs jsonb := '{
    "names":"Five minutes of letter cards at the start of each lesson, uppercase and lowercase together. Mix three new letters with ten known ones.",
    "sounds":"Daily phonogram card drill, saying the sound while tracing the letter. Keep missed cards in a separate pile and see them again at the end of the lesson.",
    "phon":"Begin each lesson with three minutes of sound work and no print: blend, split, then take a sound away. Use counters for each sound.",
    "sight":"Practice six sight words a week: read, trace, spell aloud, then find them in a sentence. Send the same six home.",
    "decode":"Build and change words with tiles (sat, sap, slap). Include made-up words so reading depends on the pattern, not memory.",
    "comp":"Stop after each paragraph and ask who, what and why. Have the student retell the story in order before the questions.",
    "fluency":"Read one short passage three times each lesson and chart the words per minute. Choose text read with 95% accuracy."}';
begin
  if to_regclass('public.assess_reports') is null then raise exception 'Run supabase/reports.sql first.'; end if;
  select exists (select 1 from information_schema.columns where table_schema='public' and table_name='kids' and column_name='mor_level') into hasmor;
  -- adding past results must not tick off assessments that are planned on the calendar
  select exists (select 1 from pg_trigger where tgname='assess_plan_done' and tgrelid='public.assessments'::regclass) into has_plan;
  if has_plan then alter table public.assessments disable trigger assess_plan_done; end if;

  for k in select kd.*, row_number() over (order by p.email, kd.name, kd.id) as rn from public.kids kd join public.profiles p on p.id = kd.owner
           where p.email like '%@demo.mor.invalid' and kd.tutor_id is not null loop
    n := n + 1; perform setseed(((k.rn * 37) % 1000) / 1000.0); perform random();
    g := coalesce(k.grade, '2');
    select a.preferences into prefs from public.assessments a where a.kid_id = k.id and a.kind = 'initial' and a.preferences is not null order by a.given_at desc limit 1;
    delete from public.assessments a using public.profiles p where a.kid_id = k.id and p.id = a.given_by and p.email like '%@demo.mor.invalid';
    pattern := k.rn % 10;                       -- 0-5 steady, 6-7 summer dip, 8 levels off, 9 fast
    base := .30 + random()*.26; grow := .055 + random()*.035; if pattern = 9 then grow := grow + .035; end if;
    own := array(select (random()-.5)*.18 from generate_series(1,7));
    prevcomp := null; firstcomp := null; mor := 1;

    for q in 1..5 loop
      ability := base + grow*(q-1);
      if pattern in (6,7) and q = 4 then ability := base + grow*2 - .05; elsif pattern in (6,7) and q = 5 then ability := base + grow*3.3; end if;
      if pattern = 8 and q >= 4 then ability := base + grow*2.1 + .008*(q-3); end if;
      val := array(select least(1, greatest(.08, ability + off[x] + own[x] + (random()-.5)*.03)) from generate_series(1,7) x);

      if q = 1 then
        -- the initial assessment (DCU form): totals plus results part by part
        dd := jsonb_build_object('demo', true); arr := '[]'; tot := 0; tmax := 0;
        for i in 1..11 loop v := least(1, greatest(.05, val[3] + skoff[i] + (random()-.5)*.2)); s := round(v*skmax[i]); tot := tot + s; tmax := tmax + skmax[i];
          arr := arr || jsonb_build_array(jsonb_build_array(sk[i], s, skmax[i], scale[case when v < .3 then 1 when v < .55 then 2 when v < .85 then 3 else 4 end], sk[i])); end loop;
        dd := dd || jsonb_build_object('skills', arr); o := jsonb_build_object('phon', jsonb_build_object('score', tot, 'max', tmax)); w := tot::float/tmax;
        arr := '[]'; tot := 0; tmax := 0;
        for i in 1..5 loop v := least(1, greatest(0, val[2] + .28 - .2*(i-1) + (random()-.5)*.08)); s := round(v*pgmax[i]); tot := tot + s; tmax := tmax + pgmax[i];
          arr := arr || jsonb_build_array(jsonb_build_array(pg[i], s, pgmax[i], '', 'Phonograms ' || pg[i])); end loop;
        dd := dd || jsonb_build_object('phonograms', arr); o := o || jsonb_build_object('sounds', jsonb_build_object('score', tot, 'max', tmax)); w := w + tot::float/tmax;
        arr := '[]'; tot := 0;
        for i in 1..5 loop v := least(1, greatest(0, val[5] + .3 - .14*(i-1) + (random()-.5)*.1)); s := round(v*10); tot := tot + s;
          arr := arr || jsonb_build_array(jsonb_build_array(nw[i], s, 10, '', nw[i])); end loop;
        dd := dd || jsonb_build_object('nonsense', arr); o := o || jsonb_build_object('decode', jsonb_build_object('score', tot, 'max', 50)); w := w + tot::float/50;
        arr := '[]'; tot := 0; tmax := 0;
        for i in 1..3 loop v := least(1, greatest(0, val[4] + .2 - .22*(i-1) + (random()-.5)*.06)); s := round(v*swmax[i]); tot := tot + s; tmax := tmax + swmax[i];
          arr := arr || jsonb_build_array(jsonb_build_array(sw[i], s, swmax[i], '', 'Sight words ' || sw[i])); end loop;
        dd := dd || jsonb_build_object('sight', arr); o := o || jsonb_build_object('sight', jsonb_build_object('score', tot, 'max', tmax)); w := w + tot::float/tmax;
        comp := round(w/4*100); bm := (bench->>g)::int;
        if bm is not null then wc := round(bm*val[7]); er := 3 + floor(random()*6)::int;
          o := o || jsonb_build_object('fluency', jsonb_build_object('wcpm', wc, 'read', wc+er, 'errors', er, 'seconds', 60, 'accuracy', round(wc*100.0/(wc+er))::int, 'passage', 'Demo passage', 'benchmark', bm)); end if;
        dd := dd || jsonb_build_object('fluency', jsonb_build_object('level', case when bm is null then '' else chr(66 + least(14, (g::int)*2 + floor(ability*4)::int)) end, 'comp', case when bm is null then '' when val[6] > .6 then 'Good' else 'Needs help' end),
          'readErrors', jsonb_build_array(jsonb_build_array('Omissions', 1+floor(random()*5)::int), jsonb_build_array('Substitutions', 2+floor(random()*7)::int), jsonb_build_array('Reversals', floor(random()*4)::int)),
          'spellErrors', jsonb_build_array(jsonb_build_array('Omissions', 2+floor(random()*5)::int), jsonb_build_array('Reversals', floor(random()*4)::int)),
          'writing', jsonb_build_array(jsonb_build_array('Name', 'right'), jsonb_build_array('Alphabet, lowercase', case when k.rn % 3 = 0 then 'needs work, reversed b and d' when k.rn % 3 = 1 then 'needs work, skipped two letters' else 'right, but slow' end), jsonb_build_array('Days of the week', case when ability > .42 then 'right' else 'needs work' end)),
          'notes', 'Friendly and willing to try. ' || case when val[3] < val[4] then 'Hearing the separate sounds in words is harder than recognizing words by sight.' else 'Hears sounds in words better than expected from the reading scores.' end);
        lo := 2; hi := -1; for i in 2..5 loop if val[i] < lo then lo := val[i]; weak := skill[i]; end if; if val[i] > hi then hi := val[i]; strong := skill[i]; end if; end loop;
        best := null;
      else
        o := '{}'; w := 0; wsum := 0; lo := 2; hi := -1;
        -- letter names and sounds: the same letters stay hard until they are learned
        for i in 1..2 loop s := least(26, round(val[i]*26)::int);
          select coalesce(jsonb_agg(x order by ord), '[]') into missed from (select x, ord from (select x, ord, row_number() over (order by md5(k.id::text || i || x)) as rk from unnest(case when i=1 then nameitems else sounditems end) with ordinality u(x,ord)) z where rk <= 26-s) y;
          o := o || jsonb_build_object(skill[i], jsonb_build_object('score', s, 'max', 26, 'missed', missed)); w := w + weight[i]*s/26.0; wsum := wsum + weight[i]; end loop;
        s := round(val[3]*10); o := o || jsonb_build_object('phon', jsonb_build_object('score', s, 'max', 10)); w := w + weight[3]*s/10.0; wsum := wsum + weight[3];
        -- sight words: easier levels first; the percent counts only the levels expected for the grade
        nl := case g when 'PK' then 1 when 'K' then 2 when '1' then 3 when '2' then 4 else 5 end; levels := '[]'; missed := '[]'; tot := 0; ex := 0; exmax := nl*10; best := 'Below Pre-Primer';
        for i in 1..5 loop s := greatest(0, least(10, round((val[4] + ((nl+1)/2.0 - i)*.11)*10)::int)); tot := tot + s; if i <= nl then ex := ex + s; end if; if s >= 8 then best := lv[i]; end if;
          levels := levels || jsonb_build_array(jsonb_build_object('level', lv[i], 'score', s, 'max', 10));
          select missed || coalesce(jsonb_agg(x), '[]') into missed from (select x from unnest(string_to_array(lvwords[i],' ')) x order by md5(k.id::text || x) limit 10-s) y; end loop;
        o := o || jsonb_build_object('sight', jsonb_build_object('score', tot, 'max', 50, 'levels', levels, 'expected', exmax, 'expScore', ex, 'pct', round(ex::numeric/exmax, 3), 'level', best, 'missed', missed)); w := w + weight[4]*ex/exmax; wsum := wsum + weight[4];
        s := greatest(0, least(10, round((val[5]+.1)*10)::int)); m := greatest(0, least(10, round((val[5]-.1)*10)::int));
        select coalesce(jsonb_agg(x), '[]') into missed from ((select x from unnest(realw) x order by md5(k.id::text || x) limit 10-s) union all (select x from unnest(madew) x order by md5(k.id::text || x) limit 10-m)) y;
        o := o || jsonb_build_object('decode', jsonb_build_object('score', s+m, 'max', 20, 'real', s, 'nonsense', m, 'missed', missed)); w := w + weight[5]*(s+m)/20.0; wsum := wsum + weight[5];
        bm := (bench->>g)::int; wc := round(coalesce(bm, 18)*val[7]); er := greatest(1, round((1-val[7])*9)::int);
        o := o || jsonb_build_object('fluency', jsonb_strip_nulls(jsonb_build_object('wcpm', wc, 'read', wc+er, 'errors', er, 'seconds', 60, 'accuracy', round(wc*100.0/(wc+er))::int, 'passage', case when g in ('PK','K','1') then 'early' when g in ('2','3') then 'mid' else 'upper' end, 'benchmark', bm)));
        if bm is not null then w := w + weight[7]*least(1, wc::float/bm); wsum := wsum + weight[7]; end if;
        dd := jsonb_build_object('demo', true);
        if k.rn % 25 = 0 and q = 3 then      -- a quarter where a part was left out
          o := o || jsonb_build_object('incomplete', jsonb_build_array(jsonb_build_array('Understanding', 'not done')));
        else s := round(val[6]*4); o := o || jsonb_build_object('comp', jsonb_build_object('score', s, 'max', 4)); w := w + weight[6]*s/4.0; wsum := wsum + weight[6]; end if;
        comp := round((w/wsum*100)::numeric);
        -- the strongest and weakest skill by the scores in the report
        for i in 1..5 loop b := case skill[i] when 'sight' then (o#>>'{sight,pct}')::float else (o#>>array[skill[i],'score'])::float/(o#>>array[skill[i],'max'])::float end;
          if b < lo then lo := b; weak := skill[i]; end if; if b > hi then hi := b; strong := skill[i]; end if; end loop;
      end if;

      nd := case when comp >= 85 then 'low' when comp >= 65 then 'moderate' when comp >= 45 then 'high' else 'intensive' end;
      mor := greatest(mor, least(5, 1 + floor(greatest(0, ability - .34)/.17)::int)); o := o || jsonb_build_object('composite', comp, 'mor', mor);
      les := case when q = 4 then 13 + floor(random()*5)::int else 19 + floor(random()*6)::int end;
      reached := format('MOR %s, lesson %s', mor, 3 + floor(random()*20)::int);
      strengths := praise[1 + (k.rn + q)::int % 5] || ' Best this quarter: ' || (skname->>strong) || '.';
      goals := 'Bring up ' || (skname->>weak) || ' and keep reading aloud at home four days a week.';
      if q = 1 then
        note := split_part(k.name,' ',1) || ' settled in quickly. Strongest area: ' || (skname->>strong) || '. Weakest: ' || (skname->>weak) || '.';
        rec := format('Start in MOR %s with two 45-minute lessons a week. ', mor) || (recs->>weak);
      else
        note := split_part(k.name,' ',1) || case
          when prevcomp is null then ' has a first set of quarterly scores to compare with from now on.'
          when comp - prevcomp >= 8 then ' made a big jump this quarter and is ready for a faster pace.'
          when comp - prevcomp >= 2 then ' is growing steadily. The routine is working.'
          when comp - prevcomp >= -1 then ' has leveled off. Check whether lessons are being missed and change the practice routine.'
          else ' slipped back' || case when q = 4 then ' over the summer break, which is common.' else ' this quarter.' end || ' Review before adding new patterns.' end
          || ' The skill holding reading back most is ' || (skname->>weak) || '.';
        rec := (recs->>weak) || case when prevcomp is not null and comp < prevcomp then ' Spend the first two weeks on review.' when comp >= 85 then ' Talk with the family about moving to one lesson a week.' else '' end;
      end if;

      insert into public.assessments(kid_id, kind, version, given_by, given_at, grade, scores, level, need, status, reviewed_at, progress, preferences, notes)
      values (k.id, case when q=1 then 'initial' else 'quarterly' end, case when q=1 then 'dcu-1' else 'std-1' end, k.tutor_id, dates[q] + (k.rn || ' minutes')::interval, g, o, best, nd,
        case when q=1 then 'approved' else 'submitted' end, case when q=1 then dates[1] + interval '2 days' end,
        case when q>1 then jsonb_build_object('lessons', les, 'reached', reached, 'strengths', strengths, 'goals', goals) end,
        case when q=1 then coalesce(prefs, '{"days":[1,3],"parts":["after"]}') end, null)
      returning id into aid;
      insert into public.assess_reports(assessment_id, kid_id) values (aid, k.id) on conflict do nothing;
      update public.assess_reports set data = dd, comments = note, recommendations = rec, updated_by = k.tutor_id where assessment_id = aid;
      if q > 1 and not (o ? 'incomplete') then prevcomp := comp; firstcomp := coalesce(firstcomp, comp); end if;
    end loop;

    update public.kids set created_at = least(created_at, '2025-12-01 17:00+00') where id = k.id;
    if hasmor then execute 'update public.kids set mor_level = coalesce(mor_level, $1) where id = $2' using mor, k.id; end if;
  end loop;

  if has_plan then alter table public.assessments enable trigger assess_plan_done; end if;
  if n = 0 then raise exception 'No demo students found. Run supabase/demo_data.sql first.'; end if;
  raise notice 'Demo reports: % students.', n;
end $$;

select o.name as organization, count(distinct k.id) as students, count(*) as reports,
       count(*) filter (where a.kind = 'initial') as initial_reports, count(*) filter (where a.kind = 'quarterly') as quarterly_reports
from public.assess_reports r join public.assessments a on a.id = r.assessment_id join public.kids k on k.id = r.kid_id
join public.profiles p on p.id = k.owner left join public.orgs o on o.id = k.org_id
where p.email like '%@demo.mor.invalid' group by o.name order by o.name;
