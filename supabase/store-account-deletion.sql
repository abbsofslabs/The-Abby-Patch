-- Run in Supabase SQL Editor after schema.sql
-- Enables store owners to delete their store row and to delete their own account.

-- Store owners can remove their shop listing (fabrics cascade via FK).
drop policy if exists "Store owners can delete their store" on public.stores;
create policy "Store owners can delete their store"
  on public.stores for delete
  using (auth.uid() = owner_id);

-- Profiles: allow owner to delete their profile row (used before auth user cleanup).
drop policy if exists "Profiles are deletable by owner" on public.profiles;
create policy "Profiles are deletable by owner"
  on public.profiles for delete
  using (auth.uid() = id);

-- Delete the signed-in auth user. Cascades profiles → stores → fabrics / saved_designs.
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_own_account() from public;
grant execute on function public.delete_own_account() to authenticated;
