-- Seller contact / WhatsApp number changed to +254 142 508 046 (replaces 0010).
update store_settings
set value = jsonb_set(value, '{phone}', '"+254142508046"')
where key = 'company';
