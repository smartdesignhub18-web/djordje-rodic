-- =============================================
-- RD COACHING
-- 002 - SUPER ADMIN ACCOUNT
-- Smart Design Hub
-- =============================================

update public.profiles

set
    first_name = 'Smart',
    last_name = 'Design Hub',
    role = 'super_admin',
    status = 'active'

where id = (

    select id
    from auth.users
    where email = 'smartdesignhub18@gmail.com'

)

returning
    id,
    first_name,
    last_name,
    role,
    status;