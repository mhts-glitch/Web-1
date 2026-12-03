-- Review workflow support: reviewer contact, moderation indexes, public read policy.
-- Safe to re-run.

alter table reviews add column if not exists city text;
alter table reviews add column if not exists email text;

comment on column reviews.email is
  'Optional reviewer email. Used only for status updates on the submission they made.';
comment on column reviews.city is
  'Reviewer city, shown on the public wall next to the country.';

-- Moderation queue lookups.
create index if not exists reviews_status_created_idx on reviews (status, created_at desc);
create index if not exists reviews_reference_idx on reviews (order_reference);

-- The public wall reads published + verified rows only.
drop policy if exists "published reviews are public" on reviews;
create policy "published reviews are public"
  on reviews for select
  using (status = 'published' and verified = true);

-- Anyone may submit a review; it lands as pending and unverified by default.
drop policy if exists "anyone can submit a review" on reviews;
create policy "anyone can submit a review"
  on reviews for insert
  with check (status = 'pending' and verified = false);

-- Only staff/admin may moderate.
drop policy if exists "staff moderate reviews" on reviews;
create policy "staff moderate reviews"
  on reviews for update
  using (
    exists (
      select 1 from profiles p
      where p.id = auth.uid() and p.role in ('staff', 'admin')
    )
  );
