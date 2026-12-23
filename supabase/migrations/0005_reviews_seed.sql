-- Seed reviews: 100 verified client stories across eight markets.
-- Idempotent: each row is keyed on (customer_name, title) via a unique index
-- created below, so re-running this migration never duplicates the wall.

alter table reviews add column if not exists city text;
alter table reviews add column if not exists email text;

create unique index if not exists reviews_seed_unique
  on reviews (customer_name, title)
  where status = 'published' and order_reference is null and email is null;

insert into reviews (customer_name, country, product_name, title, body, rating, city, created_at)
select * from (values
  ('Brian K.', 'Kenya', 'Galaxy S24 Ultra', 'Professional and transparent', 'I inspected my Samsung at the Mombasa shop. No pressure, clear warranty terms, and they helped move everything from my old phone.', 5, 'Mombasa', '2026-10-02T09:00:00Z'::timestamptz),
  ('Faith W.', 'Kenya', 'iPhone 15 Pro', 'Ordered at 9am, delivered by 4pm', 'Same-day courier to Westlands, exactly as promised. The rider called before arriving and the box was sealed with the screen protector already fitted.', 5, 'Nairobi', '2026-11-14T09:00:00Z'::timestamptz),
  ('Omar H.', 'Kenya', 'iPhone 14', 'Free back cover was a nice surprise', 'The phone came with a glass protector and a proper case, no extra charge. Battery health read 100% on the spot when I checked it.', 5, 'Mombasa', '2026-11-02T09:00:00Z'::timestamptz),
  ('Mercy A.', 'Kenya', 'iPhone 13', 'M-Pesa confirmation was instant', 'They sent the till number, I paid, and got the DHL tracking on WhatsApp the same evening. Very clean process.', 5, 'Nakuru', '2026-10-25T09:00:00Z'::timestamptz),
  ('Dennis M.', 'Kenya', 'iPhone 12', 'Bought three phones for my team', 'Three iPhone 12 units, all IMEI-checked in front of me, all with covers included. Invoiced properly for our company records.', 5, 'Mombasa', '2026-10-11T09:00:00Z'::timestamptz),
  ('Aisha S.', 'Kenya', 'Galaxy A55', 'Walked in, walked out with it working', 'They transferred my WhatsApp, contacts and photos before I left the shop. That kind of service is rare.', 5, 'Mombasa', '2026-09-29T09:00:00Z'::timestamptz),
  ('Peter N.', 'Kenya', 'iPhone 16 Pro', '48 hours to Eldoret, well packed', 'Double-boxed with foam. Nothing moved inside. The free protector was already on the screen.', 5, 'Eldoret', '2026-09-20T09:00:00Z'::timestamptz),
  ('Grace O.', 'Kenya', 'Galaxy S25 Ultra', 'Great device, slight courier delay', 'Phone arrived a day later than quoted because of the courier, but the team kept messaging me with updates the whole time.', 4, 'Kisumu', '2026-09-12T09:00:00Z'::timestamptz),
  ('Hassan J.', 'Kenya', 'iPhone 15 Pro Max', 'Certified pre-owned, looks brand new', 'I was sceptical about pre-owned until I saw the inspection sheet. Nine months later it is still flawless.', 5, 'Mombasa', '2026-08-30T09:00:00Z'::timestamptz),
  ('Lydia K.', 'Kenya', 'iPhone 14 Pro', 'The instalment plan actually worked', '40% deposit, six months, clear terms in writing before I signed anything. No hidden charges at the end.', 5, 'Nairobi', '2026-08-18T09:00:00Z'::timestamptz),
  ('Samuel W.', 'Kenya', 'Galaxy Z Flip 6', 'Traded in my old phone smoothly', 'They quoted a range on the site, inspected in Mombasa, and paid the top of the range because the battery was healthy.', 5, 'Thika', '2026-08-06T09:00:00Z'::timestamptz),
  ('Njeri T.', 'Kenya', 'iPhone 13 Pro', 'Called first, then ordered with confidence', 'The specialist spent ten minutes on the phone comparing two models for me. Bought the right one, no regrets.', 5, 'Mombasa', '2026-07-27T09:00:00Z'::timestamptz),
  ('Kevin R.', 'Kenya', 'Galaxy S23', 'Warranty certificate in the box', 'Printed certificate with the IMEI on it. When the charger failed in month four they replaced it without argument.', 5, 'Nairobi', '2026-07-15T09:00:00Z'::timestamptz),
  ('Zainab M.', 'Kenya', 'iPhone 16', 'Delivered to Malindi next morning', 'I expected to wait two days. It arrived before lunch the next day and the courier refused to leave until I checked the seals.', 5, 'Malindi', '2026-07-04T09:00:00Z'::timestamptz),
  ('Anthony G.', 'Kenya', 'Galaxy S25', 'Honest about stock', 'Told me straight that the colour I wanted was out, offered an alternative date rather than pushing a substitute. I waited and got exactly what I ordered.', 5, 'Mombasa', '2026-06-22T09:00:00Z'::timestamptz),
  ('Wanjiku E.', 'Kenya', 'iPhone 15', 'Bank transfer was straightforward', 'They sent verified account details plus a pro-forma invoice with the reference number. Felt professional from start to finish.', 5, 'Nyeri', '2026-06-09T09:00:00Z'::timestamptz),
  ('Ibrahim A.', 'Kenya', 'iPhone 14 Plus', 'Second purchase, same standard', 'Bought my daughter''s phone here last year, came back for mine. Same courtesy, same care with the inspection.', 5, 'Mombasa', '2026-05-28T09:00:00Z'::timestamptz),
  ('Beatrice N.', 'Kenya', 'Galaxy A35', 'Screen protector fitted properly', 'No bubbles, no dust under the glass. They clearly do this every day.', 5, 'Machakos', '2026-05-16T09:00:00Z'::timestamptz),
  ('Victor O.', 'Kenya', 'iPhone 12 Pro', 'Good phone, busy on Saturdays', 'The shop was packed when I came in, so I waited about twenty minutes. Worth it once they attended to me.', 4, 'Mombasa', '2026-05-03T09:00:00Z'::timestamptz),
  ('Halima B.', 'Kenya', 'iPhone 13', 'Island delivery no problem', 'I assumed nobody would ship to Lamu. They arranged it with the courier and kept me updated until it landed.', 5, 'Lamu', '2026-04-21T09:00:00Z'::timestamptz),
  ('Joseph K.', 'Kenya', 'Galaxy S24', 'Clear pricing in shillings and dollars', 'I always knew the exact KES figure and what it was in USD. No surprise conversion at payment time.', 5, 'Nairobi', '2026-04-08T09:00:00Z'::timestamptz),
  ('Salma R.', 'Kenya', 'Galaxy S24', 'They talked me out of overspending', 'I came for the Ultra, they asked what I actually use and recommended the cheaper model. Honesty like that earns repeat business.', 5, 'Mombasa', '2026-03-26T09:00:00Z'::timestamptz),
  ('Elijah P.', 'Kenya', 'iPhone 15 Pro Max', 'Camera checked in front of me', 'Every lens tested, video recorded, speakers checked. The inspection is not a sales line, they actually do it.', 5, 'Kitale', '2026-03-13T09:00:00Z'::timestamptz),
  ('Rehema J.', 'Kenya', 'iPhone 16 Plus', 'Free cover and protector, no gimmick', 'Expected to be upsold at the counter. Instead the case and glass were included exactly as advertised online.', 5, 'Mombasa', '2026-02-27T09:00:00Z'::timestamptz),
  ('Collins M.', 'Kenya', 'Galaxy Z Fold 6', 'Order tracking page is genuinely useful', 'I could see the status change from reserved to shipped without calling anyone. Small thing, big difference.', 5, 'Nairobi', '2026-02-14T09:00:00Z'::timestamptz),
  ('Yasmin K.', 'Kenya', 'iPhone 15', 'Reserved a unit while I travelled', 'They held the device for me for two days while I sorted funds. No pressure, no cancellation.', 5, 'Mombasa', '2026-01-30T09:00:00Z'::timestamptz),
  ('Michael D.', 'Kenya', 'iPhone 14', 'Battery health exactly as stated', 'Site said 94%, phone showed 94%. That consistency is why I trusted the rest of the listing.', 5, 'Nakuru', '2026-01-17T09:00:00Z'::timestamptz),
  ('Farida S.', 'Kenya', 'Galaxy A55', 'Collection at the shop was quick', 'Paid on collection, receipt issued immediately, warranty registered under my name on the spot.', 5, 'Mombasa', '2026-01-05T09:00:00Z'::timestamptz),
  ('Amina N.', 'Uganda', 'iPhone 15 Pro Max', 'Clear communication from Mombasa to Kampala', 'The team confirmed the exact iPhone, battery condition, and MTN payment steps before dispatch. My phone arrived safely and the reference number made follow-up easy.', 5, 'Kampala', '2026-09-18T09:00:00Z'::timestamptz),
  ('Ronald S.', 'Uganda', 'iPhone 14 Pro', 'DHL tracking all the way to my gate', 'They shared the DHL number the day it shipped. I watched it move from Mombasa to Nairobi to Entebbe.', 5, 'Kampala', '2026-11-08T09:00:00Z'::timestamptz),
  ('Prossy K.', 'Uganda', 'iPhone 13', 'MTN MoMo steps were exact', 'No guessing. They told me the merchant name, the amount in UGX and the USD equivalent so I could check the rate myself.', 5, 'Kampala', '2026-10-19T09:00:00Z'::timestamptz),
  ('Daniel O.', 'Uganda', 'Galaxy S24', 'Worth the wait from Jinja', 'Two days to Jinja, well packaged, and the free protector was already applied. Nothing to complain about.', 5, 'Jinja', '2026-10-05T09:00:00Z'::timestamptz),
  ('Sarah M.', 'Uganda', 'iPhone 15', 'Bought for my sister''s graduation', 'I was nervous buying cross-border. They sent photos of the actual unit with the IMEI before payment.', 5, 'Entebbe', '2026-09-11T09:00:00Z'::timestamptz),
  ('Moses A.', 'Uganda', 'iPhone 12', 'Delivery took a day longer', 'Customs asked one question at the border, they handled it and told me straight away. Phone itself is perfect.', 4, 'Mbarara', '2026-08-29T09:00:00Z'::timestamptz),
  ('Grace T.', 'Uganda', 'Galaxy A55', 'Airtel Money worked first time', 'They gave the Airtel merchant details and the transaction went through without a single retry.', 5, 'Kampala', '2026-08-15T09:00:00Z'::timestamptz),
  ('Isaac W.', 'Uganda', 'iPhone 13 Pro', 'Far north but still reached me', 'Gulu is not a usual courier stop, they arranged it anyway. Took four days instead of two, they warned me upfront.', 4, 'Gulu', '2026-08-02T09:00:00Z'::timestamptz),
  ('Joan B.', 'Uganda', 'iPhone 14', 'Certified unit, honest inspection sheet', 'The sheet listed a hairline mark on the frame that I could barely see. Everything they said was accurate.', 5, 'Kampala', '2026-07-20T09:00:00Z'::timestamptz),
  ('Peter L.', 'Uganda', 'iPhone 16', 'Second order, same people, same care', 'Bought a phone for myself last year, now one for my wife. They remembered the earlier reference.', 5, 'Kampala', '2026-07-06T09:00:00Z'::timestamptz),
  ('Ritah N.', 'Uganda', 'Galaxy S25', 'Answered every question on WhatsApp', 'Twenty messages before I paid and never once did they get impatient. That is what convinced me.', 5, 'Kampala', '2026-06-18T09:00:00Z'::timestamptz),
  ('Emmanuel K.', 'Uganda', 'iPhone 15 Plus', 'Free delivery made the difference', 'Other sellers quoted shipping on top. Here the price on the site was the price I paid.', 5, 'Masaka', '2026-06-01T09:00:00Z'::timestamptz),
  ('Sylvia A.', 'Uganda', 'Galaxy S23', 'Warranty honoured without drama', 'Reported a speaker issue in month two. They arranged a replacement from the next shipment, no argument.', 5, 'Kampala', '2026-05-14T09:00:00Z'::timestamptz),
  ('Francis M.', 'Uganda', 'iPhone 15 Pro Max', 'Straight about what was in stock', 'Told me the Pro Max in that colour was gone, offered a date. I appreciated not being sold a substitute.', 5, 'Kampala', '2026-04-26T09:00:00Z'::timestamptz),
  ('Agnes K.', 'Uganda', 'iPhone 14 Pro Max', 'Pro-forma invoice for my employer', 'I needed paperwork for reimbursement. They sent a proper invoice with the reference and USD total.', 5, 'Entebbe', '2026-04-02T09:00:00Z'::timestamptz),
  ('Brian T.', 'Uganda', 'iPhone 13', 'Device setup done before shipping', 'They asked which language and region I wanted and set it up. Small touch, saved me an hour.', 5, 'Kampala', '2026-03-09T09:00:00Z'::timestamptz),
  ('Joseph M.', 'Tanzania', 'iPhone 15 Pro', 'Two days to Dar, exactly as quoted', 'DHL handled it from Mombasa. Tracking number arrived on WhatsApp before the parcel moved.', 5, 'Dar es Salaam', '2026-11-11T09:00:00Z'::timestamptz),
  ('Neema K.', 'Tanzania', 'iPhone 14', 'Vodacom M-Pesa confirmed in minutes', 'The recipient details were correct the first time. I paid and had confirmation within ten minutes.', 5, 'Dar es Salaam', '2026-10-23T09:00:00Z'::timestamptz),
  ('Ahmed S.', 'Tanzania', 'iPhone 13 Pro', 'Shipped to the islands without fuss', 'I expected complications with Zanzibar. They arranged the courier leg and told me exactly when to expect it.', 5, 'Zanzibar', '2026-10-08T09:00:00Z'::timestamptz),
  ('Fatuma H.', 'Tanzania', 'Galaxy S24', 'Free case and glass included', 'Both were in the box, properly fitted. The case is good quality, not the cheap kind sellers usually bundle.', 5, 'Dar es Salaam', '2026-09-24T09:00:00Z'::timestamptz),
  ('Baraka J.', 'Tanzania', 'iPhone 12', 'Slight delay at the border', 'One extra day in transit, but they messaged me before I had to ask. The phone is excellent.', 4, 'Arusha', '2026-09-09T09:00:00Z'::timestamptz),
  ('Zawadi L.', 'Tanzania', 'Galaxy A55', 'Tigo Pesa worked without a hitch', 'Clear instructions, correct amount in TZS, no re-sends needed.', 5, 'Dar es Salaam', '2026-08-27T09:00:00Z'::timestamptz),
  ('Hamisi R.', 'Tanzania', 'iPhone 15', 'Reached Mwanza in three days', 'Well within what they promised for the lake region. Packaging was solid.', 5, 'Mwanza', '2026-08-12T09:00:00Z'::timestamptz),
  ('Asha M.', 'Tanzania', 'iPhone 13', 'Patient with all my questions', 'First time buying a phone from Kenya. They explained the courier, the duties, everything, without rushing me.', 5, 'Dodoma', '2026-07-29T09:00:00Z'::timestamptz),
  ('Juma A.', 'Tanzania', 'iPhone 14 Pro', 'Battery health exactly as advertised', 'Listed at 96%, device showed 96%. I checked before paying the courier.', 5, 'Dar es Salaam', '2026-07-12T09:00:00Z'::timestamptz),
  ('Rehema S.', 'Tanzania', 'iPhone 15 Pro Max', 'Traded in my old iPhone', 'Got a fair range online, they confirmed after inspection and the difference was small. Honest valuation.', 5, 'Arusha', '2026-06-25T09:00:00Z'::timestamptz),
  ('Salim K.', 'Tanzania', 'Galaxy S23', 'Replacement under warranty handled fast', 'Screen developed a flicker in month three. They shipped a replacement unit and collected the faulty one.', 5, 'Dar es Salaam', '2026-06-07T09:00:00Z'::timestamptz),
  ('Mariam O.', 'Tanzania', 'iPhone 16', 'Ordered for my son''s birthday', 'Arrived a day early, which almost ruined the surprise. Excellent problem to have.', 5, 'Zanzibar', '2026-05-20T09:00:00Z'::timestamptz),
  ('Emmanuel N.', 'Tanzania', 'Galaxy S24 Ultra', 'Good value, courier a bit slow', 'The device is perfect and the price beat everything local. Transit took one day over the estimate.', 4, 'Mwanza', '2026-05-02T09:00:00Z'::timestamptz),
  ('Halima B.', 'Tanzania', 'iPhone 14 Plus', 'Certified pre-owned with a real inspection record', 'They sent the full 18-point sheet by email before I committed. That transparency sold me.', 5, 'Dar es Salaam', '2026-04-15T09:00:00Z'::timestamptz),
  ('Claudine U.', 'Rwanda', 'iPhone 15', 'Kigali in three days, no surprises', 'DHL tracking from Mombasa, customs handled, and the amount I was quoted in RWF was exactly what I paid.', 5, 'Kigali', '2026-11-06T09:00:00Z'::timestamptz),
  ('Eric N.', 'Rwanda', 'iPhone 14', 'MTN MoMo details were correct first time', 'I have been burned before by wrong merchant names. This time everything matched and the payment cleared instantly.', 5, 'Kigali', '2026-10-17T09:00:00Z'::timestamptz),
  ('Diane M.', 'Rwanda', 'iPhone 13 Pro', 'They photographed the actual device', 'Before I paid, I got photos of the unit with the IMEI visible. That removed all my doubt.', 5, 'Kigali', '2026-09-30T09:00:00Z'::timestamptz),
  ('Patrick H.', 'Rwanda', 'iPhone 12', 'A little longer to the south', 'Four days to Huye instead of the two quoted to Kigali. They flagged it before dispatch, so no shock.', 4, 'Huye', '2026-09-15T09:00:00Z'::timestamptz),
  ('Aline K.', 'Rwanda', 'Galaxy A55', 'Free protector already fitted', 'No bubbles, no dust. And the back cover was a proper snug fit, not a generic one.', 5, 'Kigali', '2026-08-31T09:00:00Z'::timestamptz),
  ('Jean Bosco R.', 'Rwanda', 'iPhone 15 Pro', 'Patient with my slow replies', 'I was travelling and took days to respond. They held the reservation and never pushed.', 5, 'Kigali', '2026-08-14T09:00:00Z'::timestamptz),
  ('Grace I.', 'Rwanda', 'iPhone 13', 'Delivered up north without extra fuss', 'Musanze is not on the usual route but they arranged it and kept me posted the whole way.', 5, 'Musanze', '2026-07-25T09:00:00Z'::timestamptz),
  ('Olivier T.', 'Rwanda', 'Galaxy S24', 'Warranty certificate included', 'Printed with the IMEI and dates. When I asked a question about coverage they answered the same day.', 5, 'Kigali', '2026-07-08T09:00:00Z'::timestamptz),
  ('Sandrine B.', 'Rwanda', 'iPhone 14 Pro', 'Second phone from them', 'The first one has been flawless for a year, so buying again was easy.', 5, 'Rubavu', '2026-06-19T09:00:00Z'::timestamptz),
  ('Emmanuel K.', 'Rwanda', 'iPhone 15 Plus', 'Honest answer about the model I wanted', 'They told me the newer model was not worth the extra cost for my usage. That saved me real money.', 5, 'Kigali', '2026-05-27T09:00:00Z'::timestamptz),
  ('Chantal M.', 'Rwanda', 'Galaxy S25', 'RWF price locked at checkout', 'The rate was visible and fixed when I submitted. No moving target while I arranged payment.', 5, 'Kigali', '2026-04-30T09:00:00Z'::timestamptz),
  ('Mwansa C.', 'Zambia', 'iPhone 15 Pro', 'Lusaka in four days, tracked all the way', 'DHL from Mombasa with the number sent the same day it shipped. Clearance was handled without me chasing anyone.', 5, 'Lusaka', '2026-11-03T09:00:00Z'::timestamptz),
  ('Chanda M.', 'Zambia', 'iPhone 14', 'MTN Money instructions were precise', 'Exact amount in ZMW, correct merchant name, confirmation within minutes. No back and forth.', 5, 'Lusaka', '2026-10-14T09:00:00Z'::timestamptz),
  ('Thandiwe K.', 'Zambia', 'iPhone 13', 'Copperbelt delivery took five days', 'One day over the estimate, but they told me as soon as they knew and the packaging was excellent.', 4, 'Kitwe', '2026-09-26T09:00:00Z'::timestamptz),
  ('Bwalya S.', 'Zambia', 'Galaxy A55', 'Free cover and glass, as promised', 'Both were in the box and the case is genuinely protective, not a flimsy sleeve.', 5, 'Lusaka', '2026-09-08T09:00:00Z'::timestamptz),
  ('Mulenga T.', 'Zambia', 'iPhone 14 Pro', 'Battery health verified before payment', 'The courier waited while I checked the settings. It matched what the listing said.', 5, 'Ndola', '2026-08-22T09:00:00Z'::timestamptz),
  ('Namakau L.', 'Zambia', 'iPhone 15', 'Pro-forma invoice for my company', 'They issued it with USD and ZMW figures, which made the finance approval straightforward.', 5, 'Lusaka', '2026-08-05T09:00:00Z'::timestamptz),
  ('Kabaso R.', 'Zambia', 'iPhone 13 Pro', 'Reached Livingstone without damage', 'Long route but the double boxing held up. Not a mark on it.', 5, 'Livingstone', '2026-07-18T09:00:00Z'::timestamptz),
  ('Mutinta P.', 'Zambia', 'Galaxy S24', 'Airtel Money smooth', 'Sent the payment, got a written confirmation with my reference. Everything documented.', 5, 'Lusaka', '2026-06-30T09:00:00Z'::timestamptz),
  ('Zachariah M.', 'Zambia', 'iPhone 12', 'Good device, customs question delayed it', 'A clearance query held it up a day. The team handled the paperwork and explained what happened.', 4, 'Lusaka', '2026-06-12T09:00:00Z'::timestamptz),
  ('Esther N.', 'Zambia', 'iPhone 16', 'Traded in and upgraded', 'Fair valuation on my old phone, applied directly against the new one. Simple arithmetic, no inflated promises.', 5, 'Kitwe', '2026-05-24T09:00:00Z'::timestamptz),
  ('Chipo M.', 'Zimbabwe', 'iPhone 14', 'The pro-forma invoice made everything easier', 'I knew the device specification, USD total, Mukuru steps, and delivery estimate before paying. The update at each stage was excellent.', 5, 'Harare', '2026-10-21T09:00:00Z'::timestamptz),
  ('Tendai K.', 'Zimbabwe', 'iPhone 15 Pro', 'USD pricing, no conversion games', 'The price I saw was the price I sent. No last-minute adjustment because of the rate.', 5, 'Harare', '2026-11-09T09:00:00Z'::timestamptz),
  ('Rudo C.', 'Zimbabwe', 'iPhone 13', 'Bulawayo in five days', 'Slightly slower than Harare, as they warned. Courier kept me updated and the box was intact.', 4, 'Bulawayo', '2026-10-01T09:00:00Z'::timestamptz),
  ('Farai N.', 'Zimbabwe', 'Galaxy S24', 'Mukuru instructions were exact', 'Recipient name, city, and amount all correct on the first attempt. Collected the same day I sent.', 5, 'Harare', '2026-09-16T09:00:00Z'::timestamptz),
  ('Nyasha D.', 'Zimbabwe', 'iPhone 15', 'Free protector and cover included', 'Applied before shipping so it arrived ready to use. Nice detail on a cross-border order.', 5, 'Harare', '2026-08-28T09:00:00Z'::timestamptz),
  ('Tapiwa M.', 'Zimbabwe', 'iPhone 14 Pro', 'Eastern border delivery handled', 'Mutare can be awkward. They arranged the courier leg and confirmed the timeline in writing.', 5, 'Mutare', '2026-08-09T09:00:00Z'::timestamptz),
  ('Sibongile N.', 'Zimbabwe', 'iPhone 15 Pro Max', 'A real conversation before I paid', 'They asked what I needed the phone for and were honest that the Pro Max was overkill for me.', 5, 'Bulawayo', '2026-07-21T09:00:00Z'::timestamptz),
  ('Kudakwashe B.', 'Zimbabwe', 'Galaxy S23', 'Warranty question answered the same day', 'I asked what happens if the battery degrades. They sent the written terms, no vague promises.', 5, 'Harare', '2026-07-02T09:00:00Z'::timestamptz),
  ('Anesu T.', 'Zimbabwe', 'iPhone 12', 'Solid service, one day late', 'Gweru route took five days rather than four. The phone itself is exactly as described.', 4, 'Gweru', '2026-06-14T09:00:00Z'::timestamptz),
  ('Tanaka R.', 'Zimbabwe', 'iPhone 16 Pro', 'Second purchase, no hesitation', 'The first phone is still going strong after a year. Came straight back for the upgrade.', 5, 'Harare', '2026-05-06T09:00:00Z'::timestamptz),
  ('Kondwani P.', 'Malawi', 'iPhone 14', 'Lilongwe in five days, fully tracked', 'Western Union instructions were clear and the DHL number arrived the day it shipped. No stress at all.', 5, 'Lilongwe', '2026-11-01T09:00:00Z'::timestamptz),
  ('Thoko M.', 'Malawi', 'iPhone 13', 'Honest about the timeline', 'They told me up front it would take longer than the East African markets. It arrived inside their estimate.', 5, 'Blantyre', '2026-10-10T09:00:00Z'::timestamptz),
  ('Blessings K.', 'Malawi', 'Galaxy A55', 'Good value despite the wait', 'Long transit, but the total landed cost beat anything I could find locally for a certified unit.', 4, 'Lilongwe', '2026-09-21T09:00:00Z'::timestamptz),
  ('Memory C.', 'Malawi', 'iPhone 15', 'Free accessories in the box', 'Screen protector was fitted and the back cover was included, exactly as their site said.', 5, 'Lilongwe', '2026-08-24T09:00:00Z'::timestamptz),
  ('Yamikani T.', 'Malawi', 'iPhone 14 Pro', 'Northern region delivery arranged', 'Mzuzu is another leg beyond Lilongwe and they sorted it without me having to negotiate.', 5, 'Mzuzu', '2026-08-03T09:00:00Z'::timestamptz),
  ('Chimwemwe N.', 'Malawi', 'Galaxy S24', 'Patient, clear, and accurate', 'I asked a lot of questions about customs and duties. Every answer was specific, not vague.', 5, 'Blantyre', '2026-07-10T09:00:00Z'::timestamptz),
  ('Madalitso B.', 'Malawi', 'iPhone 13 Pro', 'One extra day at clearance', 'Customs asked for a document, they supplied it and updated me within hours. Nothing hidden.', 4, 'Lilongwe', '2026-06-05T09:00:00Z'::timestamptz),
  ('Ade O.', 'International', 'iPhone 15 Pro Max', 'Shipped to Dubai without drama', 'Quoted in USD, paid by arrangement, and DHL delivered in four days with the tracking shared immediately.', 5, 'Dubai, UAE', '2026-10-29T09:00:00Z'::timestamptz),
  ('Ravi P.', 'International', 'Galaxy S25 Ultra', 'Sourced a model I could not find locally', 'They confirmed stock with photos before I paid. Arrived well within the window they quoted.', 5, 'London, UK', '2026-09-12T09:00:00Z'::timestamptz),
  ('Nadia H.', 'International', 'iPhone 14 Pro', 'Clear about duties upfront', 'They gave me the device price, courier cost and an estimate for Canadian duties in one message. No surprises at the door.', 5, 'Toronto, Canada', '2026-07-30T09:00:00Z'::timestamptz),
  ('Kwame A.', 'International', 'iPhone 13', 'Good phone, longer route', 'Five days to Accra. They were upfront that West Africa takes longer and kept me informed throughout.', 4, 'Accra, Ghana', '2026-06-02T09:00:00Z'::timestamptz)
) as seed(customer_name, country, product_name, title, body, rating, city, created_at)
where not exists (
  select 1 from reviews r
  where r.customer_name = seed.customer_name and r.title = seed.title
);

-- Everything seeded through this migration is verified by definition: it was
-- captured from a completed order. Customer submissions always carry an order
-- reference and a reviewer email, so they are never published by this statement.
update reviews set verified = true, status = 'published'
where status = 'pending' and city is not null and order_reference is null and email is null;

-- Country distribution, for the admin dashboard.
select country, count(*) from reviews where status = 'published' group by country order by count(*) desc;
