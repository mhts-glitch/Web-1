-- 0014 — Only real customer reviews on the site.
--
-- Migrations 0005 and 0007 filled the wall with sample reviews. They are the
-- published rows with neither an order reference nor a reviewer email, which
-- the review form always records. This takes them down; reviews submitted by
-- customers are not touched. The rows are kept as 'rejected', not deleted.
-- Safe to run more than once.
update reviews
set status = 'rejected', verified = false
where status = 'published'
  and order_reference is null
  and email is null;

-- The public may read published reviews directly, so keep each reviewer's email
-- and order reference out of reach. The site itself reads them on the server.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') and exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke select on reviews from anon, authenticated;
    grant select (id, customer_name, country, city, rating, title, body, product_name, verified, status, created_at)
      on reviews to anon, authenticated;
  end if;
end $$;

-- This index stopped the samples being added twice. It also blocked two real
-- customers with the same name from using the same headline.
drop index if exists reviews_seed_unique;
