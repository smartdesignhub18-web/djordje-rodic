-- =============================================
-- RD COACHING
-- 001 - CORE DATABASE
-- Smart Design Hub
-- =============================================

begin;

-- =============================================
-- 1. KORISNICKE ULOGE
-- =============================================

create type public.user_role as enum (
    'super_admin',
    'trainer',
    'client'
);

create type public.account_status as enum (
    'pending',
    'active',
    'inactive',
    'archived'
);


-- =============================================
-- 2. KORISNICKI PROFILI
-- =============================================

create table public.profiles (

    id uuid primary key
        references auth.users(id)
        on delete cascade,

    first_name text not null default '',
    last_name text not null default '',

    phone text,
    avatar_path text,

    role public.user_role
        not null default 'client',

    status public.account_status
        not null default 'pending',

    created_at timestamptz
        not null default now(),

    updated_at timestamptz
        not null default now()

);


-- =============================================
-- 3. POVEZIVANJE TRENERA I KLIJENATA
-- =============================================

create table public.trainer_clients (

    id uuid primary key
        default gen_random_uuid(),

    trainer_id uuid not null
        references public.profiles(id)
        on delete cascade,

    client_id uuid not null
        references public.profiles(id)
        on delete cascade,

    is_active boolean
        not null default true,

    created_at timestamptz
        not null default now(),

    unique (trainer_id, client_id),

    check (trainer_id <> client_id)

);

create index trainer_clients_client_idx
    on public.trainer_clients(client_id);


-- =============================================
-- 4. AUTOMATSKO AZURIRANJE DATUMA
-- =============================================

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin

    new.updated_at = now();

    return new;

end;
$$;

create trigger profiles_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();


-- =============================================
-- 5. AUTOMATSKO KREIRANJE PROFILA
-- =============================================

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin

    insert into public.profiles (
        id,
        first_name,
        last_name,
        role,
        status
    )

    values (
        new.id,
        coalesce(
            new.raw_user_meta_data ->> 'first_name',
            ''
        ),
        coalesce(
            new.raw_user_meta_data ->> 'last_name',
            ''
        ),
        'client',
        'pending'
    );

    return new;

end;
$$;

create trigger rd_on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();


-- =============================================
-- 6. PROVERA KORISNICKE ULOGE
-- =============================================

create function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$

    select role
    from public.profiles
    where id = auth.uid()
      and status = 'active';

$$;


-- =============================================
-- 7. PROVERA VEZE TRENER - KLIJENT
-- =============================================

create function public.is_assigned_trainer(
    target_client_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$

    select exists (

        select 1
        from public.trainer_clients

        where trainer_id = auth.uid()
          and client_id = target_client_id
          and is_active = true
          and public.current_user_role() = 'trainer'

    );

$$;


-- =============================================
-- 8. OGRANICAVANJE PRISTUPA FUNKCIJAMA
-- =============================================

revoke all on function
    public.handle_new_user()
    from public, anon, authenticated;

revoke all on function
    public.set_updated_at()
    from public, anon, authenticated;

revoke all on function
    public.current_user_role()
    from public, anon;

revoke all on function
    public.is_assigned_trainer(uuid)
    from public, anon;

grant execute on function
    public.current_user_role()
    to authenticated;

grant execute on function
    public.is_assigned_trainer(uuid)
    to authenticated;


-- =============================================
-- 9. ROW LEVEL SECURITY
-- =============================================

alter table public.profiles
    enable row level security;

alter table public.trainer_clients
    enable row level security;


-- =============================================
-- 10. PRAVILA PRISTUPA PROFILIMA
-- =============================================

create policy "Users read own profile"
on public.profiles
for select
to authenticated
using (
    id = auth.uid()
);


create policy "Trainers read assigned clients"
on public.profiles
for select
to authenticated
using (
    public.is_assigned_trainer(id)
);


create policy "Users update own profile"
on public.profiles
for update
to authenticated
using (
    id = auth.uid()
    and status = 'active'
)
with check (
    id = auth.uid()
    and status = 'active'
);


-- =============================================
-- 11. PRAVILA PRISTUPA VEZAMA
-- =============================================

create policy "Users read own assignments"
on public.trainer_clients
for select
to authenticated
using (

    (
        trainer_id = auth.uid()
        and public.current_user_role() = 'trainer'
    )

    or

    (
        client_id = auth.uid()
        and public.current_user_role() = 'client'
    )

);


-- =============================================
-- 12. DOZVOLJENE KOLONE ZA IZMENU
-- =============================================

revoke all on public.profiles
    from anon, authenticated;

grant select on public.profiles
    to authenticated;

grant update (
    first_name,
    last_name,
    phone,
    avatar_path
)
on public.profiles
to authenticated;


revoke all on public.trainer_clients
    from anon, authenticated;

grant select on public.trainer_clients
    to authenticated;


commit;