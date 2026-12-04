-- Vykdyti visą failą vienu paleidimu po migracijos. Testo įrašai atšaukiami.
begin;

insert into auth.users (id, email, raw_user_meta_data) values
    ('b0000000-0000-4000-8000-000000000001', 'boomfood-test-a@example.invalid', '{"display_name":"  Eglė  "}'),
    ('b0000000-0000-4000-8000-000000000002', 'boomfood-test-b@example.invalid', '{"display_name":123}');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-000000000001","role":"authenticated","is_anonymous":false}', true);

do $$
declare
    request_id constant uuid := 'b0000000-0000-4000-8000-000000000010';
    items constant jsonb := '[{"dish_id":"cepelinai","quantity":2},{"dish_id":"saltibarsciai","quantity":1},{"dish_id":"margarita","quantity":1}]';
    order_id_a uuid;
    review_id_a uuid;
    invalid_items jsonb;
    affected integer;
begin
    if (select count(*) from public.profiles) <> 1 or not exists (
        select 1 from public.profiles where id = auth.uid() and display_name = 'Eglė'
            and balance_cents = 0 and xp = 0
    ) then
        raise exception 'Profile trigger, default balance or profile privacy failed';
    end if;

    update public.profiles set display_name = 'Eglė A' where id = auth.uid();
    get diagnostics affected = row_count;
    if affected <> 1 then raise exception 'Owner cannot update own profile'; end if;

    update public.profiles set display_name = 'Changed' where id = 'b0000000-0000-4000-8000-000000000002';
    get diagnostics affected = row_count;
    if affected <> 0 then raise exception 'Another user profile can be changed'; end if;

    begin
        update public.profiles set balance_cents = 5000 where id = auth.uid();
        raise exception 'Member can change own balance';
    exception when insufficient_privilege then null;
    end;

    order_id_a := public.place_order(request_id, items);
    if order_id_a is null or not exists (
        select 1 from public.orders where id = order_id_a and user_id = auth.uid() and status = 'received'
            and subtotal_cents = 3010 and delivery_fee_cents = 348 and total_cents = 3358
    ) or (select count(*) from public.order_items where order_id = order_id_a) <> 3 or not exists (
        select 1 from public.order_items where order_id = order_id_a and dish_id = 'cepelinai'
            and quantity = 2 and unit_price_cents = 790 and line_total_cents = 1580
    ) then
        raise exception 'Order ownership, catalog pricing, delivery fee or item snapshot failed';
    end if;
    if public.place_order(request_id, items) is distinct from order_id_a or
        (select count(*) from public.orders) <> 1 then
        raise exception 'A repeated order request created a duplicate';
    end if;

    for invalid_items in select value from jsonb_array_elements('[
        [],
        [{"dish_id":"cepelinai","quantity":0}],
        [{"dish_id":"cepelinai","quantity":1,"unit_price_cents":1}],
        [{"dish_id":"cepelinai","quantity":1},{"dish_id":"cepelinai","quantity":1}],
        [{"dish_id":"missing","quantity":1}]
    ]') loop
        begin
            perform public.place_order('b0000000-0000-4000-8000-000000000011', invalid_items);
            raise exception 'Invalid order input was accepted';
        exception when invalid_parameter_value then null;
        end;
    end loop;
    if (select count(*) from public.orders) <> 1 then raise exception 'An invalid order was saved'; end if;

    begin
        update public.orders set status = 'delivered' where id = order_id_a;
        raise exception 'Member can change order status';
    exception when insufficient_privilege then null;
    end;
    begin
        insert into public.order_items (order_id, dish_id, dish_name, restaurant_id, restaurant_name, quantity, unit_price_cents)
        values (order_id_a, 'fake', 'Fake', 'lt', 'Fake', 1, 1);
        raise exception 'Member can bypass the order function';
    exception when insufficient_privilege then null;
    end;

    insert into public.reviews (restaurant_id, rating, comment) values ('lt', 5, 'Geras maistas')
    returning id into review_id_a;
    update public.reviews set comment = 'Patiko' where id = review_id_a;
    if not exists (select id from public.reviews where id = review_id_a and author_name = 'Eglė A' and comment = 'Patiko') then
        raise exception 'Review author or own review editing failed';
    end if;
    begin
        insert into public.reviews (restaurant_id, rating, comment, author_name) values ('lt', 5, 'Patiko', 'Kitas vartotojas');
        raise exception 'Member can spoof review author';
    exception when insufficient_privilege then null;
    end;

    perform set_config('boomfood.test.order_a', order_id_a::text, true);
    perform set_config('boomfood.test.review_a', review_id_a::text, true);
end;
$$;

select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-000000000002","role":"authenticated","is_anonymous":false}', true);

do $$
declare
    order_id_a uuid := current_setting('boomfood.test.order_a')::uuid;
    review_id_a uuid := current_setting('boomfood.test.review_a')::uuid;
    order_id_b uuid;
    affected integer;
begin
    if (select count(*) from public.profiles) <> 1 or not exists (
        select 1 from public.profiles where id = auth.uid() and display_name = 'BoomFood User'
    ) or exists (select 1 from public.orders where id = order_id_a) or
        exists (select 1 from public.order_items where order_id = order_id_a) then
        raise exception 'Invalid profile metadata or cross-account data isolation failed';
    end if;

    order_id_b := public.place_order('b0000000-0000-4000-8000-000000000010', '[{"dish_id":"cepelinai","quantity":1}]');
    if order_id_b is null or order_id_b = order_id_a or (select count(*) from public.orders) <> 1 then
        raise exception 'Order request ID is not isolated by user';
    end if;

    if not exists (select id from public.reviews where id = review_id_a and rating = 5) then
        raise exception 'Public review is missing';
    end if;
    update public.reviews set rating = 1 where id = review_id_a;
    get diagnostics affected = row_count;
    if affected <> 0 then raise exception 'Another user review can be changed'; end if;
    delete from public.reviews where id = review_id_a;
    get diagnostics affected = row_count;
    if affected <> 0 then raise exception 'Another user review can be deleted'; end if;

    begin
        perform user_id from public.reviews where id = review_id_a;
        raise exception 'Review account ID is exposed';
    exception when insufficient_privilege then null;
    end;
end;
$$;

select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-000000000002","role":"authenticated","is_anonymous":true}', true);

do $$
begin
    begin
        perform public.place_order('b0000000-0000-4000-8000-000000000012', '[{"dish_id":"cepelinai","quantity":1}]');
        raise exception 'Anonymous Auth session can save an order';
    exception when insufficient_privilege then null;
    end;
    begin
        insert into public.reviews (restaurant_id, rating, comment) values ('lt', 5, 'Patiko');
        raise exception 'Anonymous Auth session can create a review';
    exception when insufficient_privilege then null;
    end;
end;
$$;

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"anon"}', true);

do $$
begin
    if not exists (select id from public.reviews where id = current_setting('boomfood.test.review_a')::uuid) then
        raise exception 'Guest cannot read public reviews';
    end if;

    if has_table_privilege('public.profiles', 'SELECT') or has_table_privilege('public.orders', 'SELECT') or
        has_table_privilege('public.order_items', 'SELECT') or has_column_privilege('public.reviews', 'user_id', 'SELECT') or
        has_function_privilege('public.place_order(uuid,jsonb)', 'EXECUTE') or
        has_column_privilege('public.reviews', 'rating', 'INSERT') then
        raise exception 'Guest has access to a protected operation';
    end if;
end;
$$;

set local role service_role;
update public.orders set status = 'delivered' where id = current_setting('boomfood.test.order_a')::uuid;
reset role;

do $$
declare
    user_id_a constant uuid := 'b0000000-0000-4000-8000-000000000001';
    order_id_a uuid := current_setting('boomfood.test.order_a')::uuid;
    review_id_a uuid := current_setting('boomfood.test.review_a')::uuid;
begin
    if not exists (select 1 from public.orders where id = order_id_a and status = 'delivered') then
        raise exception 'Service role could not update order status';
    end if;

    delete from auth.users where id = user_id_a;
    if exists (select 1 from public.profiles where id = user_id_a) or
        exists (select 1 from public.orders where id = order_id_a) or
        exists (select 1 from public.order_items where order_id = order_id_a) or
        exists (select 1 from public.reviews where id = review_id_a) then
        raise exception 'Auth, profile, order, item and review relationships did not cascade';
    end if;
end;
$$;

rollback;
select 'PASS: BoomFood permissions, order totals and relationships' as result;
