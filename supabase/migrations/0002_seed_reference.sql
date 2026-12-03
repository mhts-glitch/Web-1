-- Reference data: currencies, countries, payment methods.
-- Safe to re-run (idempotent upserts).

insert into currencies (code, label, symbol, decimals) values
  ('KES', 'Kenyan Shilling', 'KSh', 0),
  ('UGX', 'Ugandan Shilling', 'USh', 0),
  ('RWF', 'Rwandan Franc', 'FRw', 0),
  ('ZMW', 'Zambian Kwacha', 'ZK', 2),
  ('USD', 'US Dollar', '$', 2),
  ('MWK', 'Malawian Kwacha', 'MK', 0),
  ('TZS', 'Tanzanian Shilling', 'TSh', 0),
  ('ZIG', 'Zimbabwe Gold', 'ZiG', 2)
on conflict (code) do update set label = excluded.label, symbol = excluded.symbol, decimals = excluded.decimals;

insert into exchange_rates (currency, units_per_usd, markup_bps, source) values
  ('KES', 129.5, 0, 'fallback'),
  ('UGX', 3720, 0, 'fallback'),
  ('RWF', 1340, 0, 'fallback'),
  ('ZMW', 27.2, 0, 'fallback'),
  ('USD', 1, 0, 'fallback'),
  ('MWK', 1740, 0, 'fallback'),
  ('TZS', 2550, 0, 'fallback'),
  ('ZIG', 26.5, 0, 'fallback')
on conflict (currency) do nothing;

insert into countries (code, name, currency, flag, dial_code, cities, delivery_eta, shipping_usd_cents, customs_note) values
  ('KE', 'Kenya', 'KES', '🇰🇪', '+254', array['Mombasa','Nairobi','Kisumu','Nakuru','Eldoret'], 'Same-day delivery in Mombasa · 24–48h nationwide via DHL / FedEx', 0, 'Same-day delivery across Mombasa, 24–48h nationwide. Free courier delivery on every order.'),
  ('UG', 'Uganda', 'UGX', '🇺🇬', '+256', array['Kampala','Entebbe','Jinja','Mbarara','Gulu'], '1–2 business days to Kampala via DHL Express', 0, 'Cross-border delivery via DHL Express, coordinated from Mombasa.'),
  ('RW', 'Rwanda', 'RWF', '🇷🇼', '+250', array['Kigali','Huye','Musanze','Rubavu'], '2–3 business days to Kigali via DHL Express', 0, 'Delivery and destination charges confirmed before payment.'),
  ('ZM', 'Zambia', 'ZMW', '🇿🇲', '+260', array['Lusaka','Kitwe','Ndola','Livingstone'], '2–4 business days to Lusaka via DHL Express', 0, 'Shipping and clearance confirmed before payment.'),
  ('ZW', 'Zimbabwe', 'USD', '🇿🇼', '+263', array['Harare','Bulawayo','Mutare','Gweru'], '3–4 business days to Harare via DHL Express', 0, 'USD used at checkout. ZiG is an indicative reference only.'),
  ('MW', 'Malawi', 'MWK', '🇲🇼', '+265', array['Lilongwe','Blantyre','Mzuzu'], '3–5 business days to Lilongwe via DHL Express', 0, 'Shipping and clearance confirmed before payment.'),
  ('TZ', 'Tanzania', 'TZS', '🇹🇿', '+255', array['Dar es Salaam','Arusha','Mwanza','Dodoma','Zanzibar'], '1–2 business days to Dar es Salaam via DHL Express', 0, 'Delivery and destination charges confirmed before payment.'),
  ('US', 'Rest of World', 'USD', '🌍', '+', array[]::text[], '2–5 business days worldwide via DHL Express / FedEx', 0, 'International delivery, insurance, and clearance quoted before payment.')
on conflict (code) do update set
  name = excluded.name, currency = excluded.currency, cities = excluded.cities,
  delivery_eta = excluded.delivery_eta, shipping_usd_cents = excluded.shipping_usd_cents,
  customs_note = excluded.customs_note;

insert into payment_methods (id, name, instructions, kind) values
  ('mpesa', 'M-Pesa', 'Pay to the verified MAHANDI TILL or Paybill shared by our team after confirmation.', 'mobile-money'),
  ('pickup', 'Shop Pickup — Mombasa', 'Inspect your device at our Mombasa shop and pay on collection.', 'in-person'),
  ('bank', 'Bank Transfer', 'Request verified bank details from our team.', 'bank'),
  ('mtn-ug', 'MTN Mobile Money', 'Our team confirms registered MTN merchant details on WhatsApp.', 'mobile-money'),
  ('airtel-ug', 'Airtel Money', 'Our team confirms registered Airtel merchant details on WhatsApp.', 'mobile-money'),
  ('mtn-rw', 'MTN Mobile Money', 'Our team confirms registered MTN merchant details on WhatsApp.', 'mobile-money'),
  ('airtel-rw', 'Airtel Money', 'Our team confirms registered Airtel merchant details on WhatsApp.', 'mobile-money'),
  ('mtn-zm', 'MTN Mobile Money', 'Our team confirms registered MTN collection details on WhatsApp.', 'mobile-money'),
  ('airtel-zm', 'Airtel Money', 'Our team confirms registered Airtel collection details on WhatsApp.', 'mobile-money'),
  ('mukuru', 'Mukuru', 'Receive verified Mukuru recipient instructions directly from our team.', 'remittance'),
  ('western-union-zw', 'Western Union', 'Receive verified Western Union recipient instructions directly from our team.', 'remittance'),
  ('western-union-mw', 'Western Union', 'Receive verified Western Union recipient instructions directly from our team.', 'remittance'),
  ('tigo', 'Tigo Pesa', 'Our team confirms registered Tigo Pesa details on WhatsApp.', 'mobile-money'),
  ('vodacom', 'Vodacom M-Pesa', 'Our team confirms registered Vodacom M-Pesa details on WhatsApp.', 'mobile-money'),
  ('western-union-world', 'Western Union', 'Receive verified recipient instructions directly from our team.', 'remittance'),
  ('direct', 'Direct Arrangement', 'Speak with our team to agree a secure payment and delivery method.', 'arrangement')
on conflict (id) do update set name = excluded.name, instructions = excluded.instructions, kind = excluded.kind;

insert into country_payment_methods (country_code, payment_method_id, position) values
  ('KE', 'mpesa', 0), ('KE', 'pickup', 1), ('KE', 'bank', 2),
  ('UG', 'mtn-ug', 0), ('UG', 'airtel-ug', 1),
  ('RW', 'mtn-rw', 0), ('RW', 'airtel-rw', 1),
  ('ZM', 'mtn-zm', 0), ('ZM', 'airtel-zm', 1),
  ('ZW', 'mukuru', 0), ('ZW', 'western-union-zw', 1),
  ('MW', 'western-union-mw', 0),
  ('TZ', 'tigo', 0), ('TZ', 'vodacom', 1),
  ('US', 'western-union-world', 0), ('US', 'direct', 1)
on conflict do nothing;

insert into store_settings (key, value) values
  ('company', '{"name":"MAHANDI TECH SUPPLIERS","phone":"+254713702027","email":"Mahanditechsuppliers@gmail.com","location":"Mombasa, Kenya"}'::jsonb),
  ('checkout', '{"mode":"assisted","cardPayments":false,"reservationHoldMinutes":120}'::jsonb),
  ('installments', '{"minDepositPercent":10,"maxDepositPercent":90,"minMonths":3,"maxMonths":24,"annualAdminRateBps":800}'::jsonb)
on conflict (key) do update set value = excluded.value;
