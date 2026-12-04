begin;

create schema boomfood_private;

create table boomfood_private.boomfood_restaurants (
    id text primary key,
    name text not null,
    delivery_fee_cents integer not null check (delivery_fee_cents >= 0)
);

create table boomfood_private.boomfood_dishes (
    id text primary key,
    restaurant_id text not null references boomfood_private.boomfood_restaurants (id),
    name text not null,
    unit_price_cents integer not null check (unit_price_cents > 0),
    available boolean not null default true
);

alter table boomfood_private.boomfood_restaurants enable row level security;
alter table boomfood_private.boomfood_dishes enable row level security;

insert into boomfood_private.boomfood_restaurants (id, name, delivery_fee_cents) values
    ('lt', 'Lietuviška Virtuvė', 149),
    ('pizza', 'Pizza Corner', 199),
    ('burger', 'Burger House', 149),
    ('sushi', 'Sushi Point', 229),
    ('green', 'Green Bite', 179);

insert into boomfood_private.boomfood_dishes (id, restaurant_id, name, unit_price_cents) values
    ('cepelinai', 'lt', 'Cepelinai su mėsa', 790),
    ('saltibarsciai', 'lt', 'Šaltibarščiai', 480),
    ('bulviu-kugelis', 'lt', 'Bulvių kugelis', 650),
    ('kibinai', 'lt', 'Kibinai (3 vnt.)', 590),
    ('bulviniai-blynai', 'lt', 'Bulviniai blynai', 620),
    ('margarita', 'pizza', 'Pica Margarita', 950),
    ('pepperoni', 'pizza', 'Pica Pepperoni', 1090),
    ('keturi-suriai', 'pizza', 'Pica Keturi sūriai', 1150),
    ('hawaii', 'pizza', 'Pica Hawaii', 1050),
    ('calzone', 'pizza', 'Calzone', 990),
    ('klasikinis-burgeris', 'burger', 'Klasikinis burgeris', 750),
    ('surio-burgeris', 'burger', 'Sūrio burgeris', 820),
    ('bekono-burgeris', 'burger', 'Bekono burgeris', 890),
    ('vistienos-burgeris', 'burger', 'Vištienos burgeris', 790),
    ('veggie-burgeris', 'burger', 'Veggie burgeris', 780),
    ('susi-rinkinys', 'sushi', 'Suši rinkinys', 1290),
    ('kalifornijos-ritiniai', 'sushi', 'Kalifornijos ritiniai', 990),
    ('lasisos-burgeris', 'sushi', 'Lašišos burgeris', 850),
    ('miso-sriuba', 'sushi', 'Miso sriuba', 390),
    ('edamame', 'sushi', 'Edamame', 420),
    ('cezario-salotos', 'green', 'Cezario salotos', 720),
    ('veganiskas-bowl', 'green', 'Veganiškas bowl', 890),
    ('humusas', 'green', 'Humusas su daržovėmis', 550),
    ('zaliasis-smoothie', 'green', 'Žaliasis smoothie', 450),
    ('veganiskas-wrap', 'green', 'Veganiškas wrap', 690);

create table public.profiles (
    id uuid primary key references auth.users (id) on delete cascade,
    display_name text not null default 'BoomFood User'
        check (display_name = btrim(display_name) and char_length(display_name) between 2 and 30),
    xp integer not null default 0 check (xp >= 0),
    balance_cents integer not null default 0 check (balance_cents >= 0),
    created_at timestamptz not null default now()
);

create table public.orders (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles (id) on delete cascade,
    request_id uuid not null,
    status text not null default 'received'
        check (status in ('received', 'preparing', 'on_the_way', 'delivered', 'cancelled')),
    subtotal_cents integer not null check (subtotal_cents > 0),
    delivery_fee_cents integer not null check (delivery_fee_cents >= 0),
    total_cents integer generated always as (subtotal_cents + delivery_fee_cents) stored,
    created_at timestamptz not null default now(),
    unique (user_id, request_id)
);

create table public.order_items (
    order_id uuid not null references public.orders (id) on delete cascade,
    dish_id text not null,
    dish_name text not null,
    restaurant_id text not null,
    restaurant_name text not null,
    quantity integer not null check (quantity between 1 and 99),
    unit_price_cents integer not null check (unit_price_cents > 0),
    line_total_cents integer generated always as (quantity * unit_price_cents) stored,
    primary key (order_id, dish_id)
);

create table public.reviews (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
    restaurant_id text not null references boomfood_private.boomfood_restaurants (id),
    author_name text not null,
    rating integer not null check (rating between 1 and 5),
    comment text not null check (char_length(comment) between 1 and 500 and btrim(comment) <> ''),
    created_at timestamptz not null default now()
);

create index boomfood_orders_user_created_idx on public.orders (user_id, created_at desc);
create index boomfood_reviews_user_idx on public.reviews (user_id);
create index boomfood_reviews_restaurant_created_idx on public.reviews (restaurant_id, created_at desc);

create function boomfood_private.boomfood_profile_name(p_metadata jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
    select case
        when jsonb_typeof(p_metadata -> 'display_name') = 'string'
            and char_length(btrim(p_metadata ->> 'display_name')) between 2 and 30
        then btrim(p_metadata ->> 'display_name')
        else 'BoomFood User'
    end;
$$;

create function boomfood_private.boomfood_create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.profiles (id, display_name)
    values (new.id, boomfood_private.boomfood_profile_name(new.raw_user_meta_data))
    on conflict (id) do nothing;
    return new;
end;
$$;

create trigger boomfood_auth_user_created
    after insert on auth.users
    for each row execute function boomfood_private.boomfood_create_profile();

insert into public.profiles (id, display_name)
select id, boomfood_private.boomfood_profile_name(raw_user_meta_data) from auth.users
on conflict (id) do nothing;

create function boomfood_private.boomfood_set_review_author()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    select profile.display_name into new.author_name
    from public.profiles as profile
    where profile.id = new.user_id;
    return new;
end;
$$;

create trigger boomfood_review_set_author
    before insert on public.reviews
    for each row execute function boomfood_private.boomfood_set_review_author();

alter table public.profiles enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.reviews enable row level security;

revoke all on table public.profiles, public.orders, public.order_items, public.reviews
    from public, anon, authenticated;
grant select on table public.profiles, public.orders, public.order_items to authenticated;
grant update (display_name) on table public.profiles to authenticated;
grant select (id, restaurant_id, author_name, rating, comment, created_at)
    on table public.reviews to anon, authenticated;
grant insert (restaurant_id, rating, comment), update (rating, comment)
    on table public.reviews to authenticated;
grant delete on table public.reviews to authenticated;
grant select, update on table public.profiles, public.orders to service_role;

create policy profiles_select_own on public.profiles
    for select to authenticated using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles
    for update to authenticated
    using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy orders_select_own on public.orders
    for select to authenticated using (user_id = (select auth.uid()));
create policy order_items_select_own on public.order_items
    for select to authenticated using (
        exists (
            select 1 from public.orders as parent
            where parent.id = order_items.order_id and parent.user_id = (select auth.uid())
        )
    );

create policy reviews_select_public on public.reviews
    for select to anon, authenticated using (true);
create policy reviews_insert_own on public.reviews
    for insert to authenticated with check (
        user_id = (select auth.uid())
        and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
    );
create policy reviews_update_own on public.reviews
    for update to authenticated
    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy reviews_delete_own on public.reviews
    for delete to authenticated using (user_id = (select auth.uid()));

-- Kainos ir savininkas nustatomi duomenų bazėje. Užsakymas ir eilutės rašomi kartu.
create function boomfood_private.boomfood_place_order(p_request_id uuid, p_items jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_order_id uuid;
    v_lines jsonb;
    v_line_count integer;
    v_subtotal integer;
    v_delivery_fee integer;
begin
    if v_user_id is null or (auth.jwt() ->> 'is_anonymous') = 'true' then
        raise exception 'Sign in to save an order.' using errcode = '42501';
    end if;
    if p_request_id is null then
        raise exception 'An order request ID is required.' using errcode = '22023';
    end if;

    select id into v_order_id from public.orders
    where user_id = v_user_id and request_id = p_request_id;
    if v_order_id is not null then
        return v_order_id;
    end if;

    if jsonb_typeof(p_items) is distinct from 'array' then
        raise exception 'Items must be an array.' using errcode = '22023';
    end if;
    if jsonb_array_length(p_items) not between 1 and 25 then
        raise exception 'Select between 1 and 25 different dishes.' using errcode = '22023';
    end if;

    if exists (
        select 1 from jsonb_array_elements(p_items) as input(item)
        where jsonb_typeof(item) is distinct from 'object'
            or jsonb_typeof(item -> 'dish_id') is distinct from 'string'
            or jsonb_typeof(item -> 'quantity') is distinct from 'number'
            or (item ->> 'quantity') !~ '^[1-9][0-9]?$'
    ) then
        raise exception 'Each item needs a dish ID and an integer quantity from 1 to 99.'
            using errcode = '22023';
    end if;
    if exists (
        select 1 from jsonb_array_elements(p_items) as input(item)
        where (item - 'dish_id' - 'quantity') <> '{}'::jsonb
    ) then
        raise exception 'Each item accepts only dish_id and quantity.' using errcode = '22023';
    end if;
    if exists (
        select 1 from jsonb_to_recordset(p_items) as input(dish_id text)
        group by dish_id having count(*) > 1
    ) then
        raise exception 'Combine quantities for duplicate dishes.' using errcode = '22023';
    end if;

    select count(*), sum(dish.unit_price_cents * input.quantity),
        jsonb_agg(jsonb_build_object(
            'dish_id', dish.id, 'dish_name', dish.name,
            'restaurant_id', restaurant.id, 'restaurant_name', restaurant.name,
            'quantity', input.quantity, 'unit_price_cents', dish.unit_price_cents,
            'delivery_fee_cents', restaurant.delivery_fee_cents
        ))
    into v_line_count, v_subtotal, v_lines
    from jsonb_to_recordset(p_items) as input(dish_id text, quantity integer)
    join boomfood_private.boomfood_dishes as dish on dish.id = input.dish_id and dish.available
    join boomfood_private.boomfood_restaurants as restaurant on restaurant.id = dish.restaurant_id;

    if v_line_count <> jsonb_array_length(p_items) then
        raise exception 'A dish is missing or unavailable.' using errcode = '22023';
    end if;

    select sum(fee.delivery_fee_cents) into v_delivery_fee
    from (
        select distinct restaurant_id, delivery_fee_cents
        from jsonb_to_recordset(v_lines) as priced(restaurant_id text, delivery_fee_cents integer)
    ) as fee;

    insert into public.orders (user_id, request_id, subtotal_cents, delivery_fee_cents)
    values (v_user_id, p_request_id, v_subtotal, v_delivery_fee)
    on conflict (user_id, request_id) do nothing
    returning id into v_order_id;

    if v_order_id is null then
        select id into strict v_order_id from public.orders
        where user_id = v_user_id and request_id = p_request_id;
        return v_order_id;
    end if;

    insert into public.order_items (
        order_id, dish_id, dish_name, restaurant_id, restaurant_name, quantity, unit_price_cents
    )
    select v_order_id, dish_id, dish_name, restaurant_id, restaurant_name, quantity, unit_price_cents
    from jsonb_to_recordset(v_lines) as priced(
        dish_id text, dish_name text, restaurant_id text, restaurant_name text,
        quantity integer, unit_price_cents integer
    );
    return v_order_id;
end;
$$;

create function public.place_order(p_request_id uuid, p_items jsonb)
returns uuid
language sql
security invoker
set search_path = ''
as $$
    select boomfood_private.boomfood_place_order(p_request_id, p_items);
$$;

revoke all on table boomfood_private.boomfood_restaurants, boomfood_private.boomfood_dishes from public, anon, authenticated;
revoke execute on function boomfood_private.boomfood_profile_name(jsonb), boomfood_private.boomfood_create_profile(),
    boomfood_private.boomfood_set_review_author(), boomfood_private.boomfood_place_order(uuid, jsonb),
    public.place_order(uuid, jsonb) from public, anon, authenticated;
grant usage on schema boomfood_private to authenticated;
grant execute on function boomfood_private.boomfood_place_order(uuid, jsonb), public.place_order(uuid, jsonb)
    to authenticated;

commit;
