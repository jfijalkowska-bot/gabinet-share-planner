# Gabinet psychologa — Jadwiga Fijałkowska

Niezależna aplikacja Vite/React dla:

- wizytówki terapeuty,
- publicznych zapisów na wizyty,
- profilu i wynajmu gabinetu,
- panelu kalendarza i rezerwacji.

Projekt działa niezależnie od zewnętrznych edytorów i generatorów.

## Uruchomienie lokalne

Wymagania: Node.js 20+ i npm.

```bash
git clone https://github.com/jfijalkowska-bot/gabinet-share-planner.git
cd gabinet-share-planner
npm install
cp .env.example .env
npm run dev
```

## Konfiguracja Supabase

W `.env` ustaw:

- `VITE_SUPABASE_URL` — URL projektu Supabase,
- `VITE_SUPABASE_PUBLISHABLE_KEY` — publiczny klucz publishable,
- `VITE_PROFILE_PROVIDER_ID` — `user_id` z Twojego wiersza w `therapist_profiles`; przypina Twoją wizytówkę na stronie głównej.

NIGDY nie umieszczaj w frontendowym `.env` service-role key ani sekretów Stripe.

Przed wdrożeniem migracji sprawdź istniejące polityki RLS w Supabase Dashboard.
Migrację `src/supabase/migrations/20261219120000_personal_booking_flows.sql`
uruchamiaj w Supabase Dashboard → SQL Editor dopiero po dopasowaniu jej do
polityk i schematu aktywnego projektu.

Alternatywnie, lokalny deweloper może pobrać schemat z Supabase CLI:

```bash
npx supabase login
npx supabase link --project-ref <REFERENCE_ID_PROJEKTU>
npx supabase db pull
```

`REFERENCE_ID_PROJEKTU` znajduje się w URL dashboardu:
`https://supabase.com/dashboard/project/<REFERENCE_ID>`.
