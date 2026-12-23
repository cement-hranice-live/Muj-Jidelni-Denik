-- Add and normalize meal units. Safe to run more than once.
alter table public.meal_entries
  add column if not exists quantity_unit text not null default 'g';

alter table public.meal_entries
  drop constraint if exists meal_entries_quantity_unit_check;

alter table public.meal_entries
  add constraint meal_entries_quantity_unit_check
  check (quantity_unit in ('g', 'ml', 'ks'));
