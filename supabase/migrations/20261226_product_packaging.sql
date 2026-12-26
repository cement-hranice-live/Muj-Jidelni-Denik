-- Run once in the Supabase SQL Editor to enable saved product packaging and retailer labels.
alter table public.meal_entries add column if not exists product_image_url text;
alter table public.meal_entries add column if not exists retailer_name text;
