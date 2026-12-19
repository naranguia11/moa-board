-- 모아보드 Supabase 설정 기록
-- 프로젝트: moa-board (Northeast Asia (Seoul)), 2026-12-19에 Supabase에 적용함
-- 새 프로젝트에 다시 만들 때 SQL Editor에서 이 파일을 통째로 실행하면 된다.

-- ---------- 테이블 ----------

-- 보드: 로그인한 주인이 만든다
create table public.boards (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  description text check (char_length(description) <= 200),
  created_at timestamptz not null default now()
);
create index boards_owner_created_idx on public.boards (owner, created_at desc);

-- 카드: 링크를 받은 누구나 가입 없이 붙인다
-- image_path: 사진 저장소(card-images) 안의 경로, "보드id/카드사진id.jpg"
create table public.cards (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  author_name text not null check (char_length(author_name) between 1 and 20),
  content text not null check (char_length(content) between 1 and 1000),
  color text not null default 'butter' check (color in ('butter','peach','mint','sky','lilac','paper')),
  image_path text check (image_path is null or (image_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$')),
  created_at timestamptz not null default now()
);
create index cards_board_created_idx on public.cards (board_id, created_at desc);

-- ---------- 보안 규칙(RLS) ----------

alter table public.boards enable row level security;
alter table public.cards enable row level security;

create policy "누구나 보드 보기" on public.boards for select to anon, authenticated using (true);
create policy "로그인한 사람은 내 보드 만들기" on public.boards for insert to authenticated with check (owner = (select auth.uid()));
create policy "주인만 보드 지우기" on public.boards for delete to authenticated using (owner = (select auth.uid()));

create policy "누구나 카드 보기" on public.cards for select to anon, authenticated using (true);
create policy "누구나 카드 붙이기" on public.cards for insert to anon, authenticated with check (true);
create policy "보드 주인만 카드 지우기" on public.cards for delete to authenticated using (
  exists (select 1 from public.boards b where b.id = cards.board_id and b.owner = (select auth.uid()))
);

-- ---------- 웹에서 쓸 수 있는 권한 (필요한 것만) ----------
-- 프로젝트를 만들 때 "Grant API access to new tables automatically"를 꺼 두었으므로 직접 준다

grant select on public.boards, public.cards to anon, authenticated;
grant insert, delete on public.boards to authenticated;
grant insert on public.cards to anon, authenticated;
grant delete on public.cards to authenticated;
revoke truncate, references, trigger on public.boards, public.cards from anon, authenticated;

-- "Enable RLS on new tables automatically"가 만든 함수는 웹에서 부를 일이 없으므로 막는다
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- ---------- 실시간 ----------

alter publication supabase_realtime add table public.cards;

-- ---------- 사진 저장소 ----------
-- 공개 읽기(주소만 알면 보임), 1MB 이하 JPEG만. 목록 보기 규칙은 일부러 만들지 않는다.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('card-images', 'card-images', true, 1048576, array['image/jpeg']);

create policy "누구나 카드 사진 올리기" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'card-images' and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$');
