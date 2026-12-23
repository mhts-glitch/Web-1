-- 0014 — Reviews come only from customers, and their contact details stay private.
-- Safe to run more than once.

-- The review form records an email address. Rows with neither an email nor an
-- order reference did not come from it, so they are deleted. New submissions
-- still waiting for a decision are never touched.
delete from reviews
where order_reference is null
  and email is null
  and status <> 'pending';

-- The public may read published reviews directly, so keep each reviewer's email
-- and order reference out of reach. The site itself reads them on the server.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') and exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke select on reviews from anon, authenticated;
    grant select (id, customer_name, country, city, rating, title, body, product_name, verified, status, created_at)
      on reviews to anon, authenticated;
  end if;

  -- Forget files in these positions that no longer ship with the code.
  if to_regclass('public.app_migrations') is not null then
    delete from public.app_migrations
    where name ~ '^(0005|0007|0014)_'
      and name not in ('0007_delivery_promise.sql', '0014_reviews_privacy.sql');
  end if;
end $$;
