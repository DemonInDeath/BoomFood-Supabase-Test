# „BoomFood“ duomenų bazė

## Diegimas ir patikra

1. Projekto [`SQL Editor`](https://supabase.com/dashboard/project/vyiarjqsorztodvngnhi/sql/new) vienu paleidimu įvykdyk visą [migraciją](migrations/20261204000100_boomfood_database.sql).
2. Atskirame SQL lange įvykdyk visą [leidimų testą](checks/permissions.sql). Sėkmingo paleidimo pabaigoje rodoma `PASS: BoomFood permissions, order totals and relationships`. Testo įrašai atšaukiami su `ROLLBACK`.

| Lentelė | Naršyklės prieiga |
| --- | --- |
| `profiles` | Paskyra gali skaityti savo profilį ir keisti rodomą vardą. Naujos paskyros balansas ir XP yra `0`. |
| `orders`, `order_items` | Paskyra mato savo užsakymus ir jų eilutes. Funkcija `place_order` priskiria užsakymą prisijungusiai paskyrai ir skaičiuoja sumas pagal duomenų bazės katalogą. |
| `reviews` | Viešai prieinamas vardas, įvertinimas, komentaras, restoranas ir data. Prisijungęs autorius gali redaguoti ir pašalinti savo atsiliepimą. |

## Prijungimas prie svetainės

Registracija, prisijungimas, sesijos atkūrimas ir profilio vardas prijungti prie „Supabase“. [Naršyklės klientas](../js/supabase-client.js) naudoja projekto viešąjį `publishable` raktą. SQL diegimui reikia projekto administravimo prieigos. [„Supabase“ API raktai](https://supabase.com/docs/guides/getting-started/api-keys)

Lentelėje pateikti užsakymų ir atsiliepimų iškvietimai skirti tolesniam prijungimui. Dabartinėje svetainėje jų saugojimą tvarko naršyklė.

| Veiksmas | „Supabase“ kliento iškvietimas |
| --- | --- |
| Registracija | `supabase.auth.signUp({ email, password, options: { data: { display_name: name } } })` |
| Prisijungimas | `supabase.auth.signInWithPassword({ email, password })` |
| Profilis | `supabase.from('profiles').select('id,display_name,xp,balance_cents').single()` |
| Istorija | `supabase.from('orders').select('id,status,total_cents,created_at,order_items(dish_name,quantity,line_total_cents)').order('created_at', { ascending: false })` |
| Vieši restorano atsiliepimai | `supabase.from('reviews').select('id,author_name,rating,comment,created_at').eq('restaurant_id', restaurantId)` |
| Naujas atsiliepimas | `supabase.from('reviews').insert({ restaurant_id: restaurantId, rating, comment })` |

`profiles` įrašas sukuriamas kartu su paskyra. Jei projekte įjungtas el. pašto patvirtinimas, privačias lenteles užklausk tik susikūrus prisijungimo sesijai. Versk pinigines reikšmes iš centų į eurus atvaizduodamas sumas. [„Supabase Auth“ registracija](https://supabase.com/docs/reference/javascript/auth-signup)

```js
// Vieną ID sugeneruok pradėdamas pateikti konkretų užsakymą.
// Pakartojus užklausą po ryšio klaidos, naudok tą patį ID ir prekes.
const requestId = crypto.randomUUID();
const { data: orderId, error } = await supabase.rpc('place_order', {
    p_request_id: requestId,
    p_items: [{ dish_id: 'cepelinai', quantity: 2 }],
});
```

Patiekalo ID atitinka paveikslėlio failo pavadinimą be `.webp`. Prieš iškviesdamas `place_order`, sujunk pasikartojančias to paties patiekalo eilutes. Istorijoje išsaugomas užsakymo metu galiojęs patiekalo pavadinimas ir kaina. Svečio užbaigimą tvarko sąsaja, nekviesdama `place_order`. Kortelės ir pristatymo laukų reikšmės į duomenų bazę nesiunčiamos. [„Supabase“ RPC iškvietimas](https://supabase.com/docs/reference/javascript/rpc)
