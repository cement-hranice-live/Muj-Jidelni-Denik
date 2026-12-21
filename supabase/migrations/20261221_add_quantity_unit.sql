alter table public.meal_entries
add column if not exists quantity_unit text not null default 'g'
check (quantity_unit in ('g', 'ml'));
