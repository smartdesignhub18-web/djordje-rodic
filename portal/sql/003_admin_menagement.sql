-- =============================================
-- RĐ COACHING
-- 003 - ADMIN MANAGEMENT
-- Smart Design Hub
-- =============================================

begin;


-- =============================================
-- 1. PROVERA SUPER ADMINISTRATORA
-- =============================================

create or replace function public.rd_is_active_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.profiles p
        where p.id = auth.uid()
          and p.role = 'super_admin'
          and p.status = 'active'
    );
$$;

revoke all on function
public.rd_is_active_super_admin()
from public, anon, authenticated;

grant execute on function
public.rd_is_active_super_admin()
to authenticated;


-- =============================================
-- 2. ADMINISTRATORSKA STATISTIKA
-- =============================================

create or replace function public.rd_admin_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin

    if not public.rd_is_active_super_admin() then

        raise exception 'Pristup nije dozvoljen.'
        using errcode = '42501';

    end if;

    return (
        select jsonb_build_object(

            'total_users',
            count(*),

            'active_users',
            count(*) filter (
                where status = 'active'
            ),

            'pending_users',
            count(*) filter (
                where status = 'pending'
            ),

            'inactive_users',
            count(*) filter (
                where status = 'inactive'
            ),

            'archived_users',
            count(*) filter (
                where status = 'archived'
            ),

            'active_trainers',
            count(*) filter (
                where role = 'trainer'
                  and status = 'active'
            ),

            'active_clients',
            count(*) filter (
                where role = 'client'
                  and status = 'active'
            )

        )
        from public.profiles
    );

end;
$$;

revoke all on function
public.rd_admin_stats()
from public, anon, authenticated;

grant execute on function
public.rd_admin_stats()
to authenticated;


-- =============================================
-- 3. PREGLED SVIH KORISNIKA
-- =============================================

create or replace function public.rd_admin_list_users()
returns table (

    id uuid,
    email text,
    first_name text,
    last_name text,
    role text,
    status text,
    created_at timestamptz

)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin

    if not public.rd_is_active_super_admin() then

        raise exception 'Pristup nije dozvoljen.'
        using errcode = '42501';

    end if;

    return query

    select

        p.id,
        u.email::text,
        p.first_name,
        p.last_name,
        p.role::text,
        p.status::text,
        p.created_at

    from public.profiles p

    join auth.users u
        on u.id = p.id

    order by p.created_at desc;

end;
$$;

revoke all on function
public.rd_admin_list_users()
from public, anon, authenticated;

grant execute on function
public.rd_admin_list_users()
to authenticated;


-- =============================================
-- 4. PROMENA STATUSA KORISNIKA
-- =============================================

create or replace function public.rd_admin_set_user_status(

    p_user_id uuid,
    p_new_status public.account_status

)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin

    if not public.rd_is_active_super_admin() then

        raise exception 'Pristup nije dozvoljen.'
        using errcode = '42501';

    end if;


    -- Zastita sopstvenog naloga

    if p_user_id = auth.uid() then

        raise exception
        'Ne mozes menjati status sopstvenog naloga.';

    end if;


    -- Provera novog statusa

    if p_new_status is null
       or p_new_status not in (
        'active',
        'inactive',
        'archived'
    ) then

        raise exception 'Nedozvoljen status.';

    end if;


    -- Zastita super administratora

    update public.profiles p

    set status = p_new_status

    where p.id = p_user_id

      and p.role <> 'super_admin'

      and p.status <> 'pending';


    if not found then

        raise exception
        'Korisnik ne postoji ili je njegov nalog zasticen.';

    end if;

end;
$$;

revoke all on function
public.rd_admin_set_user_status(
    uuid,
    public.account_status
)
from public, anon, authenticated;

grant execute on function
public.rd_admin_set_user_status(
    uuid,
    public.account_status
)
to authenticated;


commit;