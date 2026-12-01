-- Progresso do jogo salvo na nuvem (um registro por jogador). O app mescla com o salvo local.
create table if not exists public.family_fighter_saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  constraint family_fighter_saves_size check (pg_column_size(data) <= 65536)
);

alter table public.family_fighter_saves enable row level security;
revoke all on public.family_fighter_saves from anon, authenticated;
grant select on public.family_fighter_saves to authenticated;

drop policy if exists "Players can read their own save" on public.family_fighter_saves;
create policy "Players can read their own save"
  on public.family_fighter_saves
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- Grava só o próprio progresso: o usuário vem do token, nunca de um parâmetro.
create or replace function public.save_family_fighter_progress(p_data jsonb, p_version integer default 1)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  saved_at timestamptz := now();
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'invalid save' using errcode = '22023';
  end if;
  if pg_column_size(p_data) > 65536 then
    raise exception 'save too large' using errcode = '22023';
  end if;
  insert into public.family_fighter_saves (user_id, data, version, updated_at)
  values (uid, p_data, coalesce(p_version, 1), saved_at)
  on conflict (user_id) do update
    set data = excluded.data, version = excluded.version, updated_at = excluded.updated_at;
  return saved_at;
end;
$$;

revoke all on function public.save_family_fighter_progress(jsonb, integer) from public, anon;
grant execute on function public.save_family_fighter_progress(jsonb, integer) to authenticated;
