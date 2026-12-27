-- Edge Functions use service_role; GRANTs were missing on profiles (and related).

grant select on table public.profiles to service_role;
grant select on table public.courses to service_role;

grant select, insert, update on table public.profiles to service_role;

drop policy if exists "profiles_select_own" on public.profiles;

create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());