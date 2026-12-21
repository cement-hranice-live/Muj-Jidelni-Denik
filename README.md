# Můj jídelní deník

Mobilně přívětivá webová aplikace pro osobní evidenci jídel a orientační přehled živin.

## Aktuální stav
- Připravené základní rozhraní v češtině.
- Přihlášení a registrace přes Supabase Auth.
- Záznamy jídel jsou navržené jako soukromé pro každý účet.
- SQL schéma zapíná Row Level Security (RLS) a omezuje přístup přes `auth.uid()`.
- Zatím je nutné doplnit připojení k vlastnímu Supabase projektu.

## Nastavení databáze
1. Vytvořte Supabase projekt.
2. V SQL Editoru spusťte celý soubor `supabase/schema.sql`.
3. V Project Settings → API zkopírujte Project URL a veřejný publishable/anon klíč.
4. V souboru `app.js` nahraďte hodnoty `SUPABASE_URL` a `SUPABASE_ANON_KEY`.
5. Nikdy nevkládejte do webu `service_role` klíč ani heslo k databázi.
6. V Supabase Auth nastavte povolené adresy aplikace po zapnutí hostingu.

## Nasazení
Repozitář lze publikovat přes GitHub Pages (Settings → Pages → Deploy from a branch → main → /root).

## Plán
- vyhledávání ve společné databázi potravin,
- vlastní recepty a výpočet porcí,
- historie a přehledy,
- plánování jídel,
- import dostupných dat z exportu Kalorických tabulek.

Aplikace nemá nastavovat cíle pro hubnutí ani extrémní limity. Výživové údaje jsou orientační a mají sloužit k přehledu, ne jako lékařské doporučení.
