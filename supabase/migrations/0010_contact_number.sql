-- Seller contact / WhatsApp number changed to +254 734 655 171.
update store_settings
set value = jsonb_set(value, '{phone}', '"+254734655171"')
where key = 'company';
