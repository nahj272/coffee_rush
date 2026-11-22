-- 커피 러시 DB (Supabase)
-- 붙이는 곳: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체를 붙여넣기 → Run
-- 표(users) · 보안 규칙 · 기록 +1 함수를 한 번에 만듦


-- 1. 사용자 표: 한 사람당 한 줄, id = 구글 로그인으로 생긴 사용자 번호
create table public.users (
  id         uuid primary key references auth.users (id) on delete cascade,
  nickname   text not null check (char_length(nickname) between 1 and 8),   -- 닉네임: 1~8글자
  wins       int  not null default 0 check (wins >= 0),                       -- 이긴 판
  losses     int  not null default 0 check (losses >= 0),                     -- 진 판
  ties       int  not null default 0 check (ties >= 0),                       -- 비긴 판
  pawn       text not null default 'red' check (pawn in ('red', 'blue')),     -- 말 색
  created_at timestamptz not null default now()                               -- 가입한 때
);


-- 2. 보안 규칙 (RLS): 자기 줄만 읽고 · 만들고 · 고칠 수 있음, 지우기는 막음
alter table public.users enable row level security;

create policy "내 기록 읽기" on public.users
  for select to authenticated
  using (id = auth.uid());

-- 처음 만들 때는 승 · 패 · 무 합이 1 이하 (결과 창에서 로그인하면 방금 끝낸 한 판이 첫 기록)
create policy "내 기록 만들기" on public.users
  for insert to authenticated
  with check (id = auth.uid() and wins + losses + ties <= 1);

create policy "내 기록 고치기" on public.users
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());


-- 3. 고칠 수 있는 칸 정하기: 브라우저에서는 닉네임 · 말 색만 직접 바꿀 수 있음
--    승 · 패 · 무는 아래 add_result 함수로만 +1 (wins: 9999 같은 조작을 막음)
revoke insert, update, delete on public.users from anon, authenticated;
grant insert (id, nickname, wins, losses, ties, pawn) on public.users to authenticated;
grant update (nickname, pawn) on public.users to authenticated;


-- 4. 한 판 결과 +1: kind = 'win' · 'loss' · 'tie' (셋 중 하나만 1 늘어남)
create function public.add_result(kind text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if kind not in ('win', 'loss', 'tie') then
    raise exception '알 수 없는 결과: %', kind;
  end if;

  update public.users set
    wins   = wins   + (kind = 'win')::int,
    losses = losses + (kind = 'loss')::int,
    ties   = ties   + (kind = 'tie')::int
  where id = auth.uid();
end;
$$;

revoke execute on function public.add_result(text) from public, anon;
grant execute on function public.add_result(text) to authenticated;
