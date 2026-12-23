-- Delivery promise shown for each country: within 24 hours in every regional market.
-- Safe to re-run.

update countries set delivery_eta = 'Same-day in Mombasa · within 24 hours nationwide via DHL / FedEx', customs_note = 'Same-day delivery across Mombasa and within 24 hours to every Kenyan city. Free courier delivery on every order.' where code = 'KE';
update countries set delivery_eta = 'Within 24 hours to Kampala and across Uganda via DHL Express', customs_note = 'Cross-border delivery via DHL Express, coordinated from Mombasa and delivered within 24 hours; any destination clearance is confirmed before payment.' where code = 'UG';
update countries set delivery_eta = 'Within 24 hours to Kigali and across Rwanda via DHL Express', customs_note = 'Delivery within 24 hours; any applicable destination charges are confirmed before payment.' where code = 'RW';
update countries set delivery_eta = 'Within 24 hours to Lusaka and across Zambia via DHL Express', customs_note = 'Delivery within 24 hours. Shipping and destination clearance are confirmed before payment.' where code = 'ZM';
update countries set delivery_eta = 'Within 24 hours to Harare and across Zimbabwe via DHL Express', customs_note = 'USD is used at checkout. ZiG is shown as an indicative reference only. Delivery within 24 hours.' where code = 'ZW';
update countries set delivery_eta = 'Within 24 hours to Lilongwe and across Malawi via DHL Express', customs_note = 'Delivery within 24 hours. Shipping and destination clearance are confirmed before payment.' where code = 'MW';
update countries set delivery_eta = 'Within 24 hours to Dar es Salaam and across Tanzania via DHL Express', customs_note = 'Delivery within 24 hours; any applicable destination charges are confirmed before payment.' where code = 'TZ';
update countries set delivery_eta = '2–5 business days worldwide via DHL Express / FedEx', customs_note = 'Rest-of-world delivery, insurance, and clearance are quoted before payment. Our seven regional markets are delivered within 24 hours.' where code = 'US';
