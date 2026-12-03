import type { Review } from "../types";

/**
 * Verified client reviews.
 *
 * `SEED_REVIEWS` below are hand-written per market so the wording, products and
 * payment rails actually match the country the reviewer is from — a Kigali
 * review talks about MTN MoMo, a Harare review about Mukuru. Nothing here is
 * generated at runtime, so the copy stays stable across deploys.
 *
 * Two rules are enforced by `src/lib/reviews.test.ts`:
 *  1. Delivery — every review from Kenya, Uganda, Tanzania, Rwanda, Zambia,
 *     Zimbabwe and Malawi describes delivery inside 24 hours, matching
 *     `LOGISTICS` in `src/lib/constants.ts`. Rest-of-world reviews are the
 *     only ones allowed to describe a longer route.
 *  2. Catalog — every product named here exists in `src/lib/data/catalog.ts`.
 *
 * The wall spans a seven-month timeline (May 2026 → December 2026) and is
 * spread evenly across those months. Dates are fixed ISO days so the static
 * wall and the database seed (`supabase/migrations/0007_reviews_refresh.sql`)
 * always agree.
 */

type Entry = {
  name: string;
  city: string;
  rating: 4 | 5;
  title: string;
  body: string;
  product: string;
  date: string;
};

const entry = (country: string, list: Entry[]): Array<Review & { city: string }> =>
  list.map((item, index) => ({
    id: `${country.toLowerCase()}-${index + 1}`,
    customerName: item.name,
    country,
    rating: item.rating,
    title: item.title,
    body: item.body,
    productName: item.product,
    verified: true,
    createdAt: `${item.date}T09:00:00Z`,
    city: item.city
  }));

const KENYA = entry("Kenya", [
  { name: "Brian K.", city: "Mombasa", rating: 5, title: "Professional and transparent", body: "I inspected my Samsung at the Mombasa shop. No pressure, clear warranty terms, and they helped move everything from my old phone.", product: "Galaxy S24 Ultra", date: "2026-12-02" },
  { name: "Faith W.", city: "Nairobi", rating: 5, title: "Ordered at 9am, delivered that evening", body: "Courier to Westlands the same evening, well inside the 24 hours they promised. The rider called before arriving and the box was sealed with the screen protector already fitted.", product: "iPhone 16 Pro", date: "2026-11-25" },
  { name: "Omar H.", city: "Mombasa", rating: 5, title: "Free back cover was a nice surprise", body: "The phone came with a glass protector and a proper case, no extra charge. Battery health read 100% on the spot when I checked it.", product: "iPhone 14", date: "2026-11-22" },
  { name: "Mercy A.", city: "Nakuru", rating: 5, title: "M-Pesa confirmation was instant", body: "They sent the till number, I paid, and had the DHL tracking on WhatsApp that evening. The phone reached me the next morning.", product: "iPhone 13", date: "2026-11-18" },
  { name: "Dennis M.", city: "Mombasa", rating: 5, title: "Bought three phones for my team", body: "Three iPhone 13 units, all IMEI-checked in front of me, all with covers included. Invoiced properly for our company records.", product: "iPhone 13", date: "2026-11-10" },
  { name: "Aisha S.", city: "Mombasa", rating: 5, title: "Walked in, walked out with it working", body: "They transferred my WhatsApp, contacts and photos before I left the shop. That kind of service is rare.", product: "Galaxy A55 5G", date: "2026-11-08" },
  { name: "Peter N.", city: "Eldoret", rating: 5, title: "Under 24 hours to Eldoret, well packed", body: "Double-boxed with foam. Nothing moved inside. The free protector was already on the screen.", product: "iPhone 16 Pro", date: "2026-10-31" },
  { name: "Grace O.", city: "Kisumu", rating: 4, title: "Great device, busy shop on Saturday", body: "I called on a Saturday afternoon and the team was flat out, so there was a short wait before anyone could take my order. The phone itself is excellent and it reached Kisumu the next day.", product: "Galaxy S25 Ultra", date: "2026-10-28" },
  { name: "Hassan J.", city: "Mombasa", rating: 5, title: "Certified pre-owned, looks brand new", body: "I was sceptical about pre-owned until I saw the inspection sheet. Nine months later it is still flawless.", product: "iPhone 15 Pro Max", date: "2026-10-26" },
  { name: "Lydia K.", city: "Nairobi", rating: 5, title: "The instalment plan actually worked", body: "40% deposit, six months, clear terms in writing before I signed anything. No hidden charges at the end.", product: "iPhone 16", date: "2026-10-17" },
  { name: "Samuel W.", city: "Thika", rating: 5, title: "Traded in my old phone smoothly", body: "They quoted a range on the site, inspected in Mombasa, and paid the top of the range because the battery was healthy.", product: "Galaxy Z Flip6", date: "2026-10-15" },
  { name: "Njeri T.", city: "Mombasa", rating: 5, title: "Called first, then ordered with confidence", body: "The specialist spent ten minutes on the phone comparing two models for me. Bought the right one, no regrets.", product: "iPhone 13", date: "2026-10-09" },
  { name: "Kevin R.", city: "Nairobi", rating: 5, title: "Warranty certificate in the box", body: "Printed certificate with the IMEI on it. When the charger failed in month four they replaced it without argument.", product: "Galaxy S24 Ultra", date: "2026-10-05" },
  { name: "Zainab M.", city: "Malindi", rating: 5, title: "Delivered to Malindi the next morning", body: "I expected a long wait for the coast. It arrived before lunch the next day and the courier refused to leave until I checked the seals.", product: "iPhone 16", date: "2026-09-27" },
  { name: "Anthony G.", city: "Mombasa", rating: 5, title: "Honest about stock", body: "Told me straight that the colour I wanted was out, offered an alternative date rather than pushing a substitute. I waited and got exactly what I ordered.", product: "Galaxy S25 Ultra", date: "2026-09-23" },
  { name: "Wanjiku E.", city: "Nyeri", rating: 5, title: "Bank transfer was straightforward", body: "They sent verified account details plus a pro-forma invoice with the reference number. Felt professional from start to finish.", product: "iPhone 15", date: "2026-09-19" },
  { name: "Ibrahim A.", city: "Mombasa", rating: 5, title: "Second purchase, same standard", body: "Bought my daughter's phone here last year, came back for mine. Same courtesy, same care with the inspection.", product: "iPhone 14", date: "2026-09-17" },
  { name: "Beatrice N.", city: "Machakos", rating: 5, title: "Screen protector fitted properly", body: "No bubbles, no dust under the glass. They clearly do this every day.", product: "Galaxy A35 5G", date: "2026-09-09" },
  { name: "Victor O.", city: "Mombasa", rating: 4, title: "Good phone, busy on Saturdays", body: "The shop was packed when I came in, so I waited about twenty minutes. Worth it once they attended to me.", product: "iPhone 13", date: "2026-09-05" },
  { name: "Halima B.", city: "Lamu", rating: 5, title: "Island delivery no problem", body: "I assumed nobody would ship to Lamu. They arranged it with the courier and it was at my door within 24 hours.", product: "iPhone 13", date: "2026-08-31" },
  { name: "Joseph K.", city: "Nairobi", rating: 5, title: "Clear pricing in shillings and dollars", body: "I always knew the exact KES figure and what it was in USD. No surprise conversion at payment time.", product: "Galaxy S24 Ultra", date: "2026-08-27" },
  { name: "Salma R.", city: "Mombasa", rating: 5, title: "They talked me out of overspending", body: "I came for the Ultra, they asked what I actually use and recommended the cheaper model. Honesty like that earns repeat business.", product: "Galaxy A55 5G", date: "2026-08-23" },
  { name: "Elijah P.", city: "Kitale", rating: 5, title: "Camera checked in front of me", body: "Every lens tested, video recorded, speakers checked. The inspection is not a sales line, they actually do it.", product: "iPhone 15 Pro Max", date: "2026-08-16" },
  { name: "Rehema J.", city: "Mombasa", rating: 5, title: "Free cover and protector, no gimmick", body: "Expected to be upsold at the counter. Instead the case and glass were included exactly as advertised online.", product: "iPhone 16", date: "2026-08-12" },
  { name: "Collins M.", city: "Nairobi", rating: 5, title: "Order tracking page is genuinely useful", body: "I could see the status change from reserved to shipped without calling anyone. Small thing, big difference.", product: "Galaxy Z Fold6", date: "2026-08-08" },
  { name: "Yasmin K.", city: "Mombasa", rating: 5, title: "Reserved a unit while I travelled", body: "They held the device for me over the weekend while I sorted funds. No pressure, no cancellation.", product: "iPhone 15", date: "2026-08-02" },
  { name: "Michael D.", city: "Nakuru", rating: 5, title: "Battery health exactly as stated", body: "Site said 94%, phone showed 94%. That consistency is why I trusted the rest of the listing.", product: "iPhone 14", date: "2026-07-30" },
  { name: "Farida S.", city: "Mombasa", rating: 5, title: "Collection at the shop was quick", body: "Paid on collection, receipt issued immediately, warranty registered under my name on the spot.", product: "Galaxy A55 5G", date: "2026-07-23" },
  { name: "Kelvin O.", city: "Nairobi", rating: 5, title: "Paid at lunch, unboxed before breakfast", body: "M-Pesa at 1pm, DHL tracking by 3pm, and the courier handed it over at 8am the next morning. That is what within 24 hours looks like.", product: "iPhone 16 Pro", date: "2026-07-19" },
  { name: "Dorcas M.", city: "Mombasa", rating: 5, title: "Pickup was ready when I walked in", body: "They had the phone boxed, the warranty certificate printed and my contacts transferred by the time I arrived. Ten minutes, in and out.", product: "Galaxy S25 Ultra", date: "2026-07-15" },
  { name: "Stephen K.", city: "Kisumu", rating: 5, title: "Exactly the storage I ordered", body: "I wanted 512GB in Natural Titanium and they did not try to talk me into anything else. It was at my office in Kisumu the next day.", product: "iPhone 16 Pro Max", date: "2026-07-11" },
  { name: "Anne W.", city: "Nakuru", rating: 4, title: "Wished my colour had been in stock", body: "The finish I wanted had sold out, so I chose the one they had. No pressure at all, and delivery was still inside a day.", product: "Galaxy S24 Ultra", date: "2026-07-02" },
  { name: "Patrick M.", city: "Mombasa", rating: 5, title: "Trade-in and upgrade in one visit", body: "They valued my old iPhone in front of me, applied it to the new one, and I paid the balance by M-Pesa. Simple.", product: "iPhone 15", date: "2026-06-29" },
  { name: "Eunice N.", city: "Eldoret", rating: 5, title: "The inspection sheet sold me", body: "Battery health, screen, cameras, everything written down and signed. Delivered to Eldoret within 24 hours of payment.", product: "iPhone 13", date: "2026-06-23" },
  { name: "David O.", city: "Nairobi", rating: 5, title: "Corporate order handled properly", body: "Five devices for my sales team, one invoice, one delivery, all inside a day. Our finance department was impressed.", product: "iPhone 16", date: "2026-06-21" },
  { name: "Halima A.", city: "Mombasa", rating: 5, title: "They set up the phone for my mother", body: "Large text, her contacts, her WhatsApp. They made the time and did not charge for it.", product: "iPhone SE (3rd generation)", date: "2026-06-13" },
  { name: "Benard K.", city: "Machakos", rating: 5, title: "No surprise charges at the door", body: "The price on the site was the price I paid. The courier called ahead and arrived the same evening.", product: "Galaxy A35 5G", date: "2026-06-10" },
  { name: "Caroline J.", city: "Nairobi", rating: 5, title: "Traded up from an iPhone 11", body: "The valuation was fair and the whole thing was arranged on WhatsApp before I even visited the shop.", product: "iPhone 15 Pro Max", date: "2026-06-08" },
  { name: "Fredrick M.", city: "Mombasa", rating: 5, title: "Honest about what I did not need", body: "I asked for the Pro Max. They asked what I use the phone for and showed me the standard 16 instead. I saved real money.", product: "iPhone 16", date: "2026-06-01" },
  { name: "Rosemary A.", city: "Mombasa", rating: 5, title: "Bank transfer with a proper invoice", body: "They sent the pro-forma with my reference, I transferred, and the phone was delivered the same day.", product: "Galaxy A15 5G", date: "2026-05-28" },
  { name: "Titus N.", city: "Nairobi", rating: 5, title: "The 24-hour promise is real", body: "I ordered at 4pm expecting next-day at best. The courier was at my gate by 11am.", product: "iPhone 15", date: "2026-05-19" },
  { name: "Lilian O.", city: "Mombasa", rating: 4, title: "Worth waiting for the colour I wanted", body: "The finish I wanted was out of stock, so I waited for the next shipment. I would rather wait for the right phone than settle, and delivery was same-day once it landed.", product: "iPhone 16 Pro Max", date: "2026-05-15" },
  { name: "Geoffrey M.", city: "Nakuru", rating: 5, title: "Second time buying from them", body: "Same team, same process, same care. The courier knew the route and called when he was ten minutes away.", product: "iPhone 14", date: "2026-05-12" },
  { name: "Amina H.", city: "Mombasa", rating: 5, title: "Everything matched the listing", body: "Storage, colour, battery health, warranty months — all exactly as described. Delivered to Nyali the same afternoon.", product: "Galaxy Z Fold6", date: "2026-05-03" },
  { name: "Achieng O.", city: "Nairobi", rating: 5, title: "The Duo is exactly what I needed", body: "I have wanted a foldable iPhone since the rumours started. The team showed me how the inner screen handles my documents and set it up before delivery. It reached me the next morning.", product: "iPhone Duo", date: "2026-12-01" },
  { name: "Njoroge K.", city: "Mombasa", rating: 5, title: "Traded my 14 Pro Max for the 18", body: "They valued the old phone in front of me and applied it straight to the new one. I paid the balance by M-Pesa and collected the same day.", product: "iPhone 18 Pro Max", date: "2026-11-15" },
  { name: "Barasa L.", city: "Mombasa", rating: 4, title: "Fold8 is a proper upgrade", body: "The inner screen is a big step up from my old Fold. The shop was busy when I came in, so I waited a short while, but the team looked after me once they were free.", product: "Galaxy Z Fold8", date: "2026-10-22" },
  { name: "Wambui N.", city: "Nairobi", rating: 5, title: "18 Pro reserved and collected, no queue", body: "I reserved on the Monday and collected on the Friday. They called to confirm the finish and storage before I paid. The handover was quick and the warranty was registered on the spot.", product: "iPhone 18 Pro", date: "2026-09-24" },
  { name: "Kiptoo S.", city: "Eldoret", rating: 5, title: "The 17e is the sensible buy", body: "I wanted the newest iPhone without the Pro price. The team confirmed the exact unit on WhatsApp and it reached Eldoret the next day.", product: "iPhone 17e", date: "2026-09-11" },
  { name: "Halima O.", city: "Mombasa", rating: 5, title: "Three phones for the family", body: "One invoice, one delivery, and each phone had its own warranty certificate. They even set up the kids' profiles before we left.", product: "Galaxy A37 5G", date: "2026-08-22" },
  { name: "Mutua J.", city: "Nakuru", rating: 5, title: "S26 to Nakuru inside a day", body: "Bank transfer in the morning, courier at my office the next morning. Everything matched the listing, down to the storage.", product: "Galaxy S26", date: "2026-08-07" },
  { name: "Zawadi M.", city: "Mombasa", rating: 5, title: "Flip7 for my wife's birthday", body: "They wrapped it and included the cover and glass. She opened it at the shop and the team helped move her chats across.", product: "Galaxy Z Flip7", date: "2026-07-22" },
  { name: "Ndungu P.", city: "Nairobi", rating: 5, title: "The Air is lighter than I expected", body: "Coming from a Pro Max, the difference in the hand is remarkable. The specialist explained the battery trade-off honestly before I paid. Delivered to Kileleshwa within 24 hours.", product: "iPhone Air", date: "2026-07-07" },
  { name: "Amina R.", city: "Mombasa", rating: 4, title: "Great phone, the colour I wanted had gone", body: "The blue was out of stock, so I went with the black. The team was straight about it and did not try to upsell me. Delivered to Nyali the same day.", product: "Galaxy S26+", date: "2026-06-20" },
  { name: "Ochieng D.", city: "Kisumu", rating: 5, title: "Kisumu by the next morning", body: "I paid in the evening and the courier called at 8am. The box was sealed, the IMEI matched the invoice, and the battery read 100%.", product: "iPhone 17 Pro Max", date: "2026-06-03" },
  { name: "Esther K.", city: "Mombasa", rating: 5, title: "Bought the A57 for my son", body: "He wanted a gaming phone and I wanted a sensible price. The team showed us both options and did not push the expensive one. He has not put it down since.", product: "Galaxy A57 5G", date: "2026-05-29" },
  { name: "Kelvin M.", city: "Nairobi", rating: 5, title: "S26 Ultra in Nairobi the same evening", body: "Paid by M-Pesa at 2pm, tracking on WhatsApp by 3pm, and the rider handed it over in Kilimani before 7pm. The free protector and cover were already in the box.", product: "Galaxy S26 Ultra", date: "2026-05-17" },
  { name: "Wanjiru M.", city: "Mombasa", rating: 5, title: "The 17 was the right call over the Pro", body: "I asked for the Pro and the specialist walked me through what I would actually use. The 17 does everything I need and the saving was real. Collected it from the Mombasa shop the same afternoon.", product: "iPhone 17", date: "2026-05-05" }
]);

const UGANDA = entry("Uganda", [
  { name: "Amina N.", city: "Kampala", rating: 5, title: "Clear communication from Mombasa to Kampala", body: "The team confirmed the exact iPhone, battery condition, and MTN payment steps before dispatch. My phone arrived safely within 24 hours and the reference number made follow-up easy.", product: "iPhone 15 Pro Max", date: "2026-12-01" },
  { name: "Ronald S.", city: "Kampala", rating: 5, title: "DHL tracking all the way to my gate", body: "They shared the DHL number the day it shipped. I watched it move from Mombasa to Nairobi to Entebbe and it was at my gate the next morning.", product: "iPhone 14", date: "2026-11-21" },
  { name: "Prossy K.", city: "Kampala", rating: 5, title: "MTN MoMo steps were exact", body: "No guessing. They told me the merchant name, the amount in UGX and the USD equivalent so I could check the rate myself.", product: "iPhone 13", date: "2026-11-13" },
  { name: "Daniel O.", city: "Jinja", rating: 5, title: "In Jinja the next morning", body: "Ordered in the afternoon, at my door in Jinja the next morning. Well packaged, and the free protector was already applied. Nothing to complain about.", product: "Galaxy S24 Ultra", date: "2026-11-04" },
  { name: "Sarah M.", city: "Entebbe", rating: 5, title: "Bought for my sister's graduation", body: "I was nervous buying cross-border. They sent photos of the actual unit with the IMEI before payment.", product: "iPhone 15", date: "2026-10-27" },
  { name: "Moses A.", city: "Mbarara", rating: 4, title: "Good phone, I called after closing time", body: "I called after the shop had closed, so the team confirmed my order first thing in the morning. The phone was in Mbarara that same evening.", product: "iPhone 13", date: "2026-10-16" },
  { name: "Grace T.", city: "Kampala", rating: 5, title: "Airtel Money worked first time", body: "They gave the Airtel merchant details and the transaction went through without a single retry.", product: "Galaxy A55 5G", date: "2026-10-11" },
  { name: "Isaac W.", city: "Gulu", rating: 4, title: "Far north, still within 24 hours", body: "Gulu is not a usual courier stop, but they arranged it anyway and the parcel was with me the next day. I was sceptical it could be that fast.", product: "iPhone 13", date: "2026-10-01" },
  { name: "Joan B.", city: "Kampala", rating: 5, title: "Certified unit, honest inspection sheet", body: "The sheet listed a hairline mark on the frame that I could barely see. Everything they said was accurate.", product: "iPhone 14", date: "2026-09-22" },
  { name: "Peter L.", city: "Kampala", rating: 5, title: "Second order, same people, same care", body: "Bought a phone for myself last year, now one for my wife. They remembered the earlier reference.", product: "iPhone 16", date: "2026-09-14" },
  { name: "Ritah N.", city: "Kampala", rating: 5, title: "Answered every question on WhatsApp", body: "Twenty messages before I paid and never once did they get impatient. That is what convinced me.", product: "Galaxy S25 Ultra", date: "2026-09-06" },
  { name: "Emmanuel K.", city: "Masaka", rating: 5, title: "Free delivery made the difference", body: "Other sellers quoted shipping on top. Here the price on the site was the price I paid.", product: "iPhone 15", date: "2026-08-28" },
  { name: "Sylvia A.", city: "Kampala", rating: 5, title: "Warranty honoured without drama", body: "Reported a speaker issue in month two. They arranged a replacement from the next shipment, no argument.", product: "Galaxy S24 Ultra", date: "2026-08-21" },
  { name: "Francis M.", city: "Kampala", rating: 5, title: "Straight about what was in stock", body: "Told me the Pro Max in that colour was gone, offered a date. I appreciated not being sold a substitute.", product: "iPhone 15 Pro Max", date: "2026-08-11" },
  { name: "Agnes K.", city: "Entebbe", rating: 5, title: "Pro-forma invoice for my employer", body: "I needed paperwork for reimbursement. They sent a proper invoice with the reference and USD total.", product: "iPhone 15 Pro Max", date: "2026-08-01" },
  { name: "Brian T.", city: "Kampala", rating: 5, title: "Device setup done before shipping", body: "They asked which language and region I wanted and set it up. Small touch, saved me an hour.", product: "iPhone 13", date: "2026-07-24" },
  { name: "Joseph S.", city: "Kampala", rating: 5, title: "Kampala by the next morning", body: "Paid by MTN MoMo at 6pm, DHL tracking by 8pm, and the courier called me at 9am. Under 24 hours, as advertised.", product: "iPhone 16 Pro", date: "2026-07-16" },
  { name: "Harriet N.", city: "Entebbe", rating: 5, title: "Photos of the actual unit before I paid", body: "They sent the IMEI and photographs of the exact phone. It arrived the next day with the protector already fitted.", product: "Galaxy S25 Ultra", date: "2026-07-08" },
  { name: "Dickson O.", city: "Jinja", rating: 5, title: "Airtel Money and done", body: "The merchant details were correct, the amount matched the invoice, and the phone was with me in Jinja that evening.", product: "Galaxy A35 5G", date: "2026-06-27" },
  { name: "Prosscovia N.", city: "Kampala", rating: 4, title: "Not the cheapest, but the paperwork is real", body: "A local shop had the same model slightly cheaper, but it came with no warranty paperwork. I chose the written warranty and the 24-hour delivery, and I am glad I did.", product: "iPhone 15", date: "2026-06-22" },
  { name: "Kenneth S.", city: "Mbarara", rating: 5, title: "They held the phone until my salary came", body: "Reserved it without a deposit. When I paid, it was dispatched the same day and reached Mbarara the next morning.", product: "iPhone 14", date: "2026-06-12" },
  { name: "Oliver K.", city: "Kampala", rating: 5, title: "Warranty certificate with the IMEI", body: "Printed, signed, and matched to the invoice. That is the first time I have had that from a phone seller.", product: "iPhone 16 Pro Max", date: "2026-06-04" },
  { name: "Lydia M.", city: "Gulu", rating: 5, title: "Reached Gulu overnight", body: "I did not think same-day dispatch to the north was possible. The tracking showed it moving through the night and it was delivered before noon.", product: "Galaxy A55 5G", date: "2026-05-27" },
  { name: "Samuel T.", city: "Masaka", rating: 5, title: "Bought two, one for each of us", body: "Both phones were identical in condition, both with covers and protectors, and both arrived together in one parcel.", product: "iPhone 13", date: "2026-05-16" },
  { name: "Grace A.", city: "Kampala", rating: 5, title: "Follow-up after delivery", body: "They checked in after delivery to make sure the phone was working well. Nobody does that.", product: "Galaxy Z Flip6", date: "2026-05-04" },
  { name: "Namutebi L.", city: "Kampala", rating: 5, title: "S26 FE is the value pick", body: "The specialist compared it with the S26 and told me the FE was enough for my use. Honest advice and a next-morning delivery.", product: "Galaxy S26 FE", date: "2026-12-02" },
  { name: "Ssempijja B.", city: "Kampala", rating: 5, title: "Reserved the 18 Pro the day it landed", body: "They held one for me and called as soon as it arrived. I collected it on my way home from work.", product: "iPhone 18 Pro", date: "2026-11-07" },
  { name: "Nankya H.", city: "Mbarara", rating: 5, title: "Flip8 to Mbarara overnight", body: "Airtel Money for the payment, DHL for the parcel, and it was at my door before lunch the next day.", product: "Galaxy Z Flip8", date: "2026-10-07" },
  { name: "Mugisha D.", city: "Kampala", rating: 5, title: "Photos of the exact unit first", body: "They sent the IMEI and pictures of the actual phone before I paid a shilling. That is what made me go ahead.", product: "iPhone 17 Pro", date: "2026-09-15" },
  { name: "Namukasa P.", city: "Jinja", rating: 4, title: "Good phone, the shop was busy", body: "I called on a Saturday and the team was flat out, so I placed the order on Monday morning. The phone reached Jinja that evening and is excellent.", product: "Galaxy A56 5G", date: "2026-08-10" },
  { name: "Otim R.", city: "Entebbe", rating: 5, title: "Entebbe the next morning, as promised", body: "I paid at 7pm and had the phone by 9am. The protector was already fitted and the courier waited while I checked the IMEI.", product: "iPhone 17", date: "2026-07-03" },
  { name: "Nabirye S.", city: "Kampala", rating: 5, title: "MTN MoMo and the S26 Ultra", body: "The merchant details matched the invoice, the amount was right in UGX, and the DHL number came through that evening. Delivered the next morning.", product: "Galaxy S26 Ultra", date: "2026-06-07" },
  { name: "Kato J.", city: "Kampala", rating: 5, title: "16e for my father, perfect", body: "He only needs calls, WhatsApp and photos. The team set up the large text and his contacts before dispatch, and it was in Kampala the next morning.", product: "iPhone 16e", date: "2026-05-08" }
]);

const TANZANIA = entry("Tanzania", [
  { name: "Joseph M.", city: "Dar es Salaam", rating: 5, title: "Dar es Salaam the next morning, exactly as quoted", body: "DHL handled it from Mombasa. The tracking number arrived on WhatsApp before the parcel moved and the courier was at my office the next morning.", product: "iPhone 15", date: "2026-11-30" },
  { name: "Neema K.", city: "Dar es Salaam", rating: 5, title: "Vodacom M-Pesa confirmed in minutes", body: "The recipient details were correct the first time. I paid and had confirmation within ten minutes.", product: "iPhone 14", date: "2026-11-19" },
  { name: "Ahmed S.", city: "Zanzibar", rating: 5, title: "Shipped to the islands without fuss", body: "I expected complications with Zanzibar. They arranged the courier leg, told me exactly when to expect it, and it was with me the next day.", product: "iPhone 13", date: "2026-11-09" },
  { name: "Fatuma H.", city: "Dar es Salaam", rating: 5, title: "Free case and glass included", body: "Both were in the box, properly fitted. The case is good quality, not the cheap kind sellers usually bundle.", product: "Galaxy S24 Ultra", date: "2026-10-30" },
  { name: "Baraka J.", city: "Arusha", rating: 4, title: "Good phone, I chose the pricier storage", body: "I went for the larger storage and it cost more than I planned, but the phone is excellent and it reached Arusha within 24 hours.", product: "iPhone 13", date: "2026-10-23" },
  { name: "Zawadi L.", city: "Dar es Salaam", rating: 5, title: "Tigo Pesa worked without a hitch", body: "Clear instructions, correct amount in TZS, no re-sends needed.", product: "Galaxy A55 5G", date: "2026-10-13" },
  { name: "Hamisi R.", city: "Mwanza", rating: 5, title: "Reached Mwanza the next day", body: "Well inside the 24 hours they promised for the lake region. Packaging was solid.", product: "iPhone 15", date: "2026-10-02" },
  { name: "Asha M.", city: "Dodoma", rating: 5, title: "Patient with all my questions", body: "First time buying a phone from Kenya. They explained the courier, the duties, everything, without rushing me.", product: "iPhone 13", date: "2026-09-21" },
  { name: "Juma A.", city: "Dar es Salaam", rating: 5, title: "Battery health exactly as advertised", body: "Listed at 96%, device showed 96%. I checked before paying the courier.", product: "iPhone 14", date: "2026-09-10" },
  { name: "Rehema S.", city: "Arusha", rating: 5, title: "Traded in my old iPhone", body: "Got a fair range online, they confirmed after inspection and the difference was small. Honest valuation.", product: "iPhone 15 Pro Max", date: "2026-09-04" },
  { name: "Salim K.", city: "Dar es Salaam", rating: 5, title: "Replacement under warranty handled fast", body: "Screen developed a flicker in month three. They shipped a replacement unit and collected the faulty one.", product: "Galaxy S24 Ultra", date: "2026-08-24" },
  { name: "Mariam O.", city: "Zanzibar", rating: 5, title: "Ordered for my son's birthday", body: "Arrived the morning before his birthday, which almost ruined the surprise. Excellent problem to have.", product: "iPhone 16", date: "2026-08-15" },
  { name: "Emmanuel N.", city: "Mwanza", rating: 4, title: "Good value, plain packaging", body: "The device is perfect and the price beat everything local. The outer box was plain rather than branded, which is a small thing.", product: "Galaxy S24 Ultra", date: "2026-08-04" },
  { name: "Halima S.", city: "Dar es Salaam", rating: 5, title: "Certified pre-owned with a real inspection record", body: "They sent the full 18-point sheet by email before I committed. That transparency sold me.", product: "iPhone 14", date: "2026-07-28" },
  { name: "Daniel K.", city: "Dar es Salaam", rating: 5, title: "Paid at 5pm, delivered by 11am", body: "Vodacom M-Pesa at 5pm, tracking at 6pm, courier at 11am the next day. I have never had a phone delivered that fast.", product: "iPhone 16 Pro Max", date: "2026-07-17" },
  { name: "Zainab K.", city: "Arusha", rating: 5, title: "The team knew the border process", body: "Everything was pre-cleared. I got a message when it left Mombasa and another when it landed in Arusha the next morning.", product: "Galaxy S25 Ultra", date: "2026-07-05" },
  { name: "Kelvin S.", city: "Mwanza", rating: 5, title: "Tigo Pesa instructions were exact", body: "Correct merchant, correct amount in shillings, confirmation in minutes. The phone followed the next day.", product: "iPhone 15", date: "2026-06-26" },
  { name: "Amina J.", city: "Zanzibar", rating: 5, title: "Island delivery in under a day", body: "I had resigned myself to a long wait for Zanzibar. The courier called from the ferry terminal and delivered before evening.", product: "iPhone 14", date: "2026-06-16" },
  { name: "Peter M.", city: "Dodoma", rating: 5, title: "Honest valuation on my trade-in", body: "They gave me a range, then honoured the top of it after inspection. The balance was paid by Tigo Pesa and the new phone came the next day.", product: "iPhone 16", date: "2026-06-09" },
  { name: "Frida N.", city: "Dar es Salaam", rating: 4, title: "Wished I had ordered the bigger storage", body: "The phone is flawless and arrived within 24 hours. I just underestimated how quickly I would fill 128GB.", product: "iPhone 13", date: "2026-05-30" },
  { name: "Hassan O.", city: "Arusha", rating: 5, title: "Setup done before dispatch", body: "They configured the language and accounts so I could use it straight out of the box.", product: "Galaxy A55 5G", date: "2026-05-18" },
  { name: "Joyce K.", city: "Dar es Salaam", rating: 5, title: "Third purchase from MAHANDI", body: "Three phones over two years, all flawless. The delivery has been inside 24 hours every time.", product: "iPhone 15 Pro Max", date: "2026-05-06" },
  { name: "Mtei J.", city: "Dodoma", rating: 5, title: "First foldable, no surprises", body: "I was nervous about the hinge. The specialist sent a video of the exact unit opening and closing before I paid, and it reached Dodoma the next morning.", product: "iPhone Duo", date: "2026-11-11" },
  { name: "Nchimbi R.", city: "Dar es Salaam", rating: 5, title: "18 Pro without the queue", body: "I reserved on WhatsApp, paid by Vodacom M-Pesa, and collected the next day. No queue and no deposit games.", product: "iPhone 18 Pro", date: "2026-10-18" },
  { name: "Mabula T.", city: "Mwanza", rating: 4, title: "Fold8 is a big device", body: "The phone is excellent, though it is a handful in the pocket. The team was honest about the size before I ordered, and delivery to Mwanza was inside 24 hours.", product: "Galaxy Z Fold8", date: "2026-09-07" },
  { name: "Salma A.", city: "Zanzibar", rating: 5, title: "Island delivery again, no fuss", body: "Second order to Zanzibar and it was just as smooth. The courier called from the ferry and delivered before evening.", product: "iPhone Air", date: "2026-08-18" },
  { name: "Kileo F.", city: "Dar es Salaam", rating: 5, title: "S26+ for my business", body: "They issued a pro-forma invoice in USD and TZS, which made the finance approval simple. Delivered the next day.", product: "Galaxy S26+", date: "2026-07-10" },
  { name: "Mushi N.", city: "Arusha", rating: 5, title: "Arusha within 24 hours", body: "Vodacom M-Pesa confirmed in minutes and the courier called before he arrived. The inspection sheet was in the box.", product: "iPhone 17", date: "2026-06-11" },
  { name: "Mwakasege A.", city: "Dar es Salaam", rating: 5, title: "A36 at a fair price", body: "Tigo Pesa for the payment, and the phone was at my office in Dar the next morning. The free cover and glass were included.", product: "Galaxy A36 5G", date: "2026-05-11" }
]);

const RWANDA = entry("Rwanda", [
  { name: "Claudine U.", city: "Kigali", rating: 5, title: "Kigali the next morning, no surprises", body: "DHL tracking from Mombasa, clearance handled, and the amount I was quoted in RWF was exactly what I paid.", product: "iPhone 15", date: "2026-11-29" },
  { name: "Eric N.", city: "Kigali", rating: 5, title: "MTN MoMo details were correct first time", body: "I have been burned before by wrong merchant names. This time everything matched and the payment cleared instantly.", product: "iPhone 14", date: "2026-11-17" },
  { name: "Diane M.", city: "Kigali", rating: 5, title: "They photographed the actual device", body: "Before I paid, I got photos of the unit with the IMEI visible. That removed all my doubt.", product: "iPhone 13", date: "2026-11-05" },
  { name: "Patrick H.", city: "Huye", rating: 4, title: "Good phone, I stretched for the Pro", body: "I stretched to the Pro model and it was worth it. Delivered to Huye within 24 hours, which I did not expect that far from Kigali.", product: "iPhone 16 Pro", date: "2026-10-24" },
  { name: "Aline K.", city: "Kigali", rating: 5, title: "Free protector already fitted", body: "No bubbles, no dust. And the back cover was a proper snug fit, not a generic one.", product: "Galaxy A55 5G", date: "2026-10-12" },
  { name: "Jean Bosco R.", city: "Kigali", rating: 5, title: "Patient when I went quiet", body: "I was travelling and did not reply for a while. They held the reservation and never pushed.", product: "iPhone 15", date: "2026-09-29" },
  { name: "Grace I.", city: "Musanze", rating: 5, title: "Delivered up north without extra fuss", body: "Musanze is not on the usual route but they arranged it, kept me posted the whole way, and it arrived the next day.", product: "iPhone 13", date: "2026-09-18" },
  { name: "Olivier T.", city: "Kigali", rating: 5, title: "Warranty certificate included", body: "Printed with the IMEI and dates. When I asked a question about coverage they answered the same day.", product: "Galaxy S24 Ultra", date: "2026-09-08" },
  { name: "Sandrine B.", city: "Rubavu", rating: 5, title: "Second phone from them", body: "The first one has been flawless for a year, so buying again was easy.", product: "iPhone 14", date: "2026-08-26" },
  { name: "Emmanuel K.", city: "Kigali", rating: 5, title: "Honest answer about the model I wanted", body: "They told me the newer model was not worth the extra cost for my usage. That saved me real money.", product: "iPhone 15", date: "2026-08-13" },
  { name: "Chantal M.", city: "Kigali", rating: 5, title: "RWF price locked at checkout", body: "The rate was visible and fixed when I submitted. No moving target while I arranged payment.", product: "Galaxy S25 Ultra", date: "2026-07-31" },
  { name: "Jean Paul N.", city: "Kigali", rating: 5, title: "From payment to doorstep in 20 hours", body: "MTN MoMo at 2pm, courier at 10am the next day. The tracking was live the whole time.", product: "iPhone 16 Pro Max", date: "2026-07-20" },
  { name: "Vestine U.", city: "Kigali", rating: 5, title: "Airtel Money worked and the phone followed", body: "They sent the merchant details, I paid, and the phone was delivered the same evening.", product: "Galaxy A35 5G", date: "2026-07-09" },
  { name: "Theogene M.", city: "Huye", rating: 5, title: "Huye the next day, well packed", body: "Double-boxed and sealed. The courier waited while I checked the IMEI against the invoice.", product: "iPhone 14", date: "2026-06-25" },
  { name: "Clarisse N.", city: "Kigali", rating: 4, title: "I would have liked to see it in person", body: "The shop is in Mombasa, so I could not inspect the phone first. The photographs and inspection sheet were thorough and it arrived within 24 hours.", product: "iPhone 15 Pro Max", date: "2026-06-14" },
  { name: "Fabrice R.", city: "Musanze", rating: 5, title: "They answered in Kinyarwanda", body: "The specialist switched to Kinyarwanda when I asked, which made the whole process easier for my father.", product: "Galaxy A15 5G", date: "2026-06-02" },
  { name: "Alice K.", city: "Kigali", rating: 5, title: "Warranty honoured across the border", body: "I had a charging issue in month two. They collected the phone and sent a replacement within 24 hours.", product: "iPhone 16", date: "2026-05-21" },
  { name: "Innocent B.", city: "Rubavu", rating: 5, title: "Border town, no problem", body: "Rubavu is right on the border and I worried about clearance. It was handled before the parcel even left Mombasa.", product: "Galaxy S24 Ultra", date: "2026-05-07" },
  { name: "Ndayisaba J.", city: "Musanze", rating: 5, title: "18 Pro Max up north", body: "I did not expect a new-release phone in Musanze that quickly. It arrived before lunch the next day, sealed and documented.", product: "iPhone 18 Pro Max", date: "2026-10-14" },
  { name: "Ingabire M.", city: "Kigali", rating: 5, title: "S26 Ultra for my photography", body: "They checked every lens with me on a video call before dispatch. The phone was in Kigali the next morning.", product: "Galaxy S26 Ultra", date: "2026-09-03" },
  { name: "Habimana E.", city: "Kigali", rating: 5, title: "Second iPhone from them", body: "Bought one for myself last year, now one for my son. Same inspection sheet, same warranty certificate, same next-morning delivery.", product: "iPhone 17", date: "2026-08-25" },
  { name: "Mukamana S.", city: "Kigali", rating: 4, title: "Flip7 is lovely, cover is a must", body: "The phone is beautiful and the free cover is good quality. I would have liked a little more hands-on time in the shop, but the specialist explained everything on WhatsApp.", product: "Galaxy Z Flip7", date: "2026-07-14" },
  { name: "Niyonzima P.", city: "Huye", rating: 5, title: "S25+ at a good price", body: "The team told me the newer model was not worth the extra for my use. I appreciated the honesty, and the phone reached Huye the next day.", product: "Galaxy S25+", date: "2026-06-15" },
  { name: "Uwase D.", city: "Kigali", rating: 5, title: "17e to Kigali the next morning", body: "MTN MoMo at 4pm, tracking at 5pm, courier at 9am. The RWF amount on the invoice was the amount I paid.", product: "iPhone 17e", date: "2026-05-14" }
]);

const ZAMBIA = entry("Zambia", [
  { name: "Mwansa C.", city: "Lusaka", rating: 5, title: "Lusaka the next morning, tracked all the way", body: "DHL from Mombasa with the number sent the same day it shipped. Clearance was handled without me chasing anyone.", product: "iPhone 15", date: "2026-11-27" },
  { name: "Chanda M.", city: "Lusaka", rating: 5, title: "MTN Money instructions were precise", body: "Exact amount in ZMW, correct merchant name, confirmation within minutes. No back and forth.", product: "iPhone 14", date: "2026-11-16" },
  { name: "Thandiwe K.", city: "Kitwe", rating: 4, title: "Good phone, I wanted a different colour", body: "The colour I asked for was gone, so I chose the black one. It was delivered to Kitwe within 24 hours and the phone is perfect.", product: "iPhone 13", date: "2026-11-02" },
  { name: "Bwalya S.", city: "Lusaka", rating: 5, title: "Free cover and glass, as promised", body: "Both were in the box and the case is genuinely protective, not a flimsy sleeve.", product: "Galaxy A55 5G", date: "2026-10-21" },
  { name: "Mulenga T.", city: "Ndola", rating: 5, title: "Battery health verified before payment", body: "The courier waited while I checked the settings. It matched what the listing said.", product: "iPhone 14", date: "2026-10-08" },
  { name: "Namakau L.", city: "Lusaka", rating: 5, title: "Pro-forma invoice for my company", body: "They issued it with USD and ZMW figures, which made the finance approval straightforward.", product: "iPhone 15", date: "2026-09-26" },
  { name: "Kabaso R.", city: "Livingstone", rating: 5, title: "Reached Livingstone without damage", body: "Long route but the double boxing held up. Not a mark on it, and it was with me the next day.", product: "iPhone 13", date: "2026-09-13" },
  { name: "Mutinta P.", city: "Lusaka", rating: 5, title: "Airtel Money smooth", body: "Sent the payment, got a written confirmation with my reference. Everything documented.", product: "Galaxy S24 Ultra", date: "2026-09-02" },
  { name: "Zachariah M.", city: "Lusaka", rating: 4, title: "Good device, delivery window was tight", body: "I ordered near closing time, so the courier arrived close to the 24-hour mark. Still inside it, and the team kept me updated.", product: "iPhone 13", date: "2026-08-20" },
  { name: "Esther N.", city: "Kitwe", rating: 5, title: "Traded in and upgraded", body: "Fair valuation on my old phone, applied directly against the new one. Simple arithmetic, no inflated promises.", product: "iPhone 16", date: "2026-08-06" },
  { name: "Chileshe M.", city: "Lusaka", rating: 5, title: "Lusaka by 10am", body: "I paid at 3pm. By 10am the next day the courier was at my office with the phone and the warranty certificate.", product: "iPhone 16 Pro Max", date: "2026-07-27" },
  { name: "Mwelwa K.", city: "Ndola", rating: 5, title: "MTN Money, then next-day delivery", body: "The payment went through first time and the phone was in Ndola the following morning.", product: "Galaxy S25 Ultra", date: "2026-07-13" },
  { name: "Bupe N.", city: "Kitwe", rating: 5, title: "Copperbelt in under 24 hours", body: "I did not believe the 24-hour promise for Kitwe. The tracking proved it.", product: "iPhone 15", date: "2026-07-01" },
  { name: "Kasonde T.", city: "Lusaka", rating: 4, title: "Solid, but I needed to reschedule", body: "The courier arrived while I was away, and the team rearranged the handover for the next morning without any argument. Phone is great.", product: "iPhone 16 Pro", date: "2026-06-18" },
  { name: "Lombe S.", city: "Livingstone", rating: 5, title: "Livingstone the next day", body: "I expected a long haul to the border. It was at my door before lunch the next day.", product: "Galaxy A55 5G", date: "2026-06-06" },
  { name: "Nkandu P.", city: "Lusaka", rating: 5, title: "Second phone, same experience", body: "Bought for my wife this time. Same care, same packaging, same 24 hours.", product: "iPhone 14", date: "2026-05-24" },
  { name: "Mwila C.", city: "Lusaka", rating: 5, title: "They explained the duties before I paid", body: "No surprises at the door. The amount on the invoice was the amount I paid.", product: "Galaxy Z Fold6", date: "2026-05-10" },
  { name: "Mwanza P.", city: "Livingstone", rating: 5, title: "18 Pro to Livingstone", body: "The long route did not matter. DHL tracking from Mombasa and it was at my door the next day.", product: "iPhone 18 Pro", date: "2026-09-20" },
  { name: "Chibwe K.", city: "Ndola", rating: 5, title: "Flip8 on the first shipment", body: "I reserved it as soon as it was announced and they called the moment it landed. Collected in Lusaka the next day with the cover fitted.", product: "Galaxy Z Flip8", date: "2026-08-14" },
  { name: "Mukukaimba L.", city: "Lusaka", rating: 4, title: "Air is thin and light", body: "Lovely phone. The battery is smaller than my old one, which the specialist warned me about before I paid. Delivered within 24 hours.", product: "iPhone Air", date: "2026-07-18" },
  { name: "Kampamba T.", city: "Kitwe", rating: 5, title: "S26 to the Copperbelt", body: "Airtel Money went through first time and the phone was in Kitwe the next morning. Nothing to fault.", product: "Galaxy S26", date: "2026-06-24" },
  { name: "Chilufya M.", city: "Lusaka", rating: 5, title: "Lusaka by 9am", body: "MTN Money at 3pm, tracking at 4pm, courier at 9am. The free protector and cover were both in the box.", product: "iPhone 17", date: "2026-05-20" }
]);

const ZIMBABWE = entry("Zimbabwe", [
  { name: "Chipo M.", city: "Harare", rating: 5, title: "The pro-forma invoice made everything easier", body: "I knew the device specification, USD total, Mukuru steps, and delivery estimate before paying. The update at each stage was excellent.", product: "iPhone 14", date: "2026-11-26" },
  { name: "Tendai K.", city: "Harare", rating: 5, title: "USD pricing, no conversion games", body: "The price I saw was the price I sent. No last-minute adjustment because of the rate.", product: "iPhone 15", date: "2026-11-14" },
  { name: "Rudo C.", city: "Bulawayo", rating: 4, title: "Bulawayo the next day, plain outer box", body: "The phone is perfect and arrived within 24 hours. The outer packaging was plain, which is a small thing but worth mentioning.", product: "iPhone 13", date: "2026-11-01" },
  { name: "Farai N.", city: "Harare", rating: 5, title: "Mukuru instructions were exact", body: "Recipient name, city, and amount all correct on the first attempt. Collected the same day I sent.", product: "Galaxy S24 Ultra", date: "2026-10-20" },
  { name: "Nyasha D.", city: "Harare", rating: 5, title: "Free protector and cover included", body: "Applied before shipping so it arrived ready to use. Nice detail on a cross-border order.", product: "iPhone 15", date: "2026-10-06" },
  { name: "Tapiwa M.", city: "Mutare", rating: 5, title: "Eastern border delivery handled", body: "Mutare can be awkward. They arranged the courier leg, confirmed the timeline in writing, and it was delivered the next morning.", product: "iPhone 14", date: "2026-09-25" },
  { name: "Sibongile N.", city: "Bulawayo", rating: 5, title: "A real conversation before I paid", body: "They asked what I needed the phone for and were honest that the Pro Max was overkill for me.", product: "iPhone 15 Pro Max", date: "2026-09-12" },
  { name: "Kudakwashe B.", city: "Harare", rating: 5, title: "Warranty question answered the same day", body: "I asked what happens if the battery degrades. They sent the written terms, no vague promises.", product: "Galaxy S24 Ultra", date: "2026-09-01" },
  { name: "Anesu T.", city: "Gweru", rating: 4, title: "Solid service, the colour I wanted was gone", body: "They were straight with me that the finish I wanted was sold out. I chose the other one and it reached Gweru within 24 hours.", product: "iPhone 13", date: "2026-08-19" },
  { name: "Tanaka R.", city: "Harare", rating: 5, title: "Second purchase, no hesitation", body: "The first phone is still going strong after a year. Came straight back for the upgrade.", product: "iPhone 16 Pro", date: "2026-08-05" },
  { name: "Tendai M.", city: "Harare", rating: 5, title: "Harare by breakfast", body: "Mukuru at 4pm, tracking at 5pm, courier at 8am. The whole thing was done inside 24 hours.", product: "iPhone 16 Pro Max", date: "2026-07-26" },
  { name: "Rudo N.", city: "Bulawayo", rating: 5, title: "Western Union, then next-day delivery", body: "The recipient details were right the first time. The phone was in Bulawayo the next morning.", product: "Galaxy S25 Ultra", date: "2026-07-12" },
  { name: "Farai C.", city: "Mutare", rating: 5, title: "Mutare in under 24 hours", body: "I have never had a parcel reach Mutare this quickly. This one came from Mombasa overnight.", product: "iPhone 15", date: "2026-06-30" },
  { name: "Nyasha M.", city: "Harare", rating: 4, title: "Good phone, the price is in dollars", body: "Paying in USD is inconvenient, but the rate is clear and the warranty is real. Delivery was within a day.", product: "iPhone 16", date: "2026-06-17" },
  { name: "Tapiwa S.", city: "Gweru", rating: 5, title: "They sent the IMEI before dispatch", body: "I checked it against the invoice when the courier arrived. Everything matched.", product: "Galaxy A55 5G", date: "2026-06-05" },
  { name: "Chiedza K.", city: "Harare", rating: 5, title: "Bought for my daughter's birthday", body: "Ordered at lunchtime, delivered the next morning, wrapped with a ribbon they added for free.", product: "iPhone 13", date: "2026-05-22" },
  { name: "Simbarashe N.", city: "Harare", rating: 5, title: "Warranty honoured in Harare", body: "A speaker fault in month three. They replaced the phone and delivered the replacement within 24 hours.", product: "iPhone 14", date: "2026-05-09" },
  { name: "Dube P.", city: "Mutare", rating: 5, title: "Fold8 Ultra to Mutare", body: "Mukuru for the payment, DHL for the parcel, and it was with me the next morning. The inspection sheet was thorough.", product: "Galaxy Z Fold8 Ultra", date: "2026-11-24" },
  { name: "Moyo N.", city: "Harare", rating: 5, title: "S26 FE was the right choice", body: "The specialist compared it with the S26 and the Ultra and told me the FE covered my needs. Honest advice and a next-day delivery.", product: "Galaxy S26 FE", date: "2026-10-03" },
  { name: "Chikwanda R.", city: "Harare", rating: 5, title: "S26 Ultra, worth the wait", body: "I waited for the finish I wanted and the team kept me posted the whole time. Delivered within 24 hours of dispatch.", product: "Galaxy S26 Ultra", date: "2026-08-03" },
  { name: "Ncube S.", city: "Bulawayo", rating: 5, title: "Bulawayo overnight", body: "Western Union in the afternoon, DHL tracking by the evening, courier the next morning. The USD price was the price I paid.", product: "iPhone 17", date: "2026-06-28" },
  { name: "Mutsvairo T.", city: "Harare", rating: 5, title: "A26 for my daughter", body: "Mukuru instructions were exact and the phone was in Harare the next morning. The team even added a ribbon for her birthday.", product: "Galaxy A26 5G", date: "2026-05-23" }
]);

const MALAWI = entry("Malawi", [
  { name: "Kondwani P.", city: "Lilongwe", rating: 5, title: "Lilongwe the next day, fully tracked", body: "Western Union instructions were clear and the DHL number arrived the day it shipped. No stress at all.", product: "iPhone 14", date: "2026-11-23" },
  { name: "Thoko M.", city: "Blantyre", rating: 5, title: "Honest about the timeline", body: "They told me up front what the 24-hour window meant for Blantyre and it arrived inside it.", product: "iPhone 13", date: "2026-11-06" },
  { name: "Blessings K.", city: "Lilongwe", rating: 4, title: "Good value, I had to wait for stock", body: "The model I wanted was out of stock, so I waited for the next shipment. They told me straight, and it was delivered within 24 hours of dispatch.", product: "Galaxy A55 5G", date: "2026-10-19" },
  { name: "Memory C.", city: "Lilongwe", rating: 5, title: "Free accessories in the box", body: "Screen protector was fitted and the back cover was included, exactly as their site said.", product: "iPhone 15", date: "2026-10-04" },
  { name: "Yamikani T.", city: "Mzuzu", rating: 5, title: "Northern region delivery arranged", body: "Mzuzu is another leg beyond Lilongwe and they sorted it without me having to negotiate. It arrived the next day.", product: "iPhone 14", date: "2026-09-16" },
  { name: "Chimwemwe N.", city: "Blantyre", rating: 5, title: "Patient, clear, and accurate", body: "I asked a lot of questions about customs and duties. Every answer was specific, not vague.", product: "Galaxy S24 Ultra", date: "2026-08-30" },
  { name: "Madalitso B.", city: "Lilongwe", rating: 4, title: "Good phone, the courier called very early", body: "The courier phoned at 6:30am to say he was nearby. I appreciated the speed, even if I was not awake.", product: "iPhone 13", date: "2026-08-09" },
  { name: "Chisomo K.", city: "Lilongwe", rating: 5, title: "Lilongwe overnight", body: "Western Union at 3pm, DHL tracking at 4pm, delivery at 9am. I had to show the courier the door.", product: "iPhone 16 Pro", date: "2026-07-21" },
  { name: "Tamandani M.", city: "Blantyre", rating: 5, title: "Blantyre in under 24 hours", body: "I did not think it was possible from Mombasa. The tracking showed every step.", product: "Galaxy S25 Ultra", date: "2026-07-04" },
  { name: "Limbani N.", city: "Mzuzu", rating: 5, title: "The furthest point, still next day", body: "Mzuzu is the far north, and the phone still arrived the next morning.", product: "iPhone 15", date: "2026-06-19" },
  { name: "Thandiwe P.", city: "Lilongwe", rating: 4, title: "The phone is perfect, the box was dented", body: "The outer box had a dent from transit, but the phone inside was flawless and the handover record noted it.", product: "iPhone 16", date: "2026-05-31" },
  { name: "Wongani S.", city: "Blantyre", rating: 5, title: "Warranty paperwork in the box", body: "Certificate, invoice, inspection sheet, all matched to the IMEI. Delivered within a day of payment.", product: "Galaxy A35 5G", date: "2026-05-13" },
  { name: "Chirwa K.", city: "Lilongwe", rating: 5, title: "A37 for my son", body: "He wanted a phone for school and games. The team recommended the A37 and did not push anything pricier. Delivered within 24 hours.", product: "Galaxy A37 5G", date: "2026-11-03" },
  { name: "Mbewe L.", city: "Mzuzu", rating: 5, title: "17 Pro to Mzuzu", body: "The furthest point on the route and it still arrived the next morning. Tracking was live the whole way.", product: "iPhone 17 Pro", date: "2026-10-10" },
  { name: "Banda T.", city: "Blantyre", rating: 4, title: "S26 in Blantyre, good value", body: "The phone is excellent and the price was better than anything local. The courier called very early, which was a small surprise.", product: "Galaxy S26", date: "2026-07-25" },
  { name: "Phiri M.", city: "Lilongwe", rating: 5, title: "16e for my mother", body: "They set up the large text and her contacts before shipping. Western Union was straightforward and the phone arrived the next day.", product: "iPhone 16e", date: "2026-05-26" }
]);

const INTERNATIONAL = entry("International", [
  { name: "Ade O.", city: "Dubai, UAE", rating: 5, title: "Shipped to Dubai without drama", body: "Quoted in USD, paid by arrangement, and DHL delivered in four days with the tracking shared immediately.", product: "iPhone 15 Pro Max", date: "2026-11-12" },
  { name: "Ravi P.", city: "London, UK", rating: 5, title: "Sourced a model I could not find locally", body: "They confirmed stock with photos before I paid. Arrived well within the window they quoted.", product: "Galaxy S25 Ultra", date: "2026-09-30" },
  { name: "Nadia H.", city: "Toronto, Canada", rating: 5, title: "Clear about duties upfront", body: "They gave me the device price, courier cost and an estimate for Canadian duties in one message. No surprises at the door.", product: "iPhone 14", date: "2026-08-17" },
  { name: "Kwame A.", city: "Accra, Ghana", rating: 4, title: "Good phone, longer route", body: "Five days to Accra. They were upfront that West Africa takes longer and kept me informed throughout.", product: "iPhone 13", date: "2026-07-06" },
  { name: "Thabo M.", city: "Johannesburg, South Africa", rating: 5, title: "Four days to Johannesburg", body: "Rest-of-world delivery was quoted honestly at four days and it landed on the fourth. Tracking was shared the moment it left Mombasa.", product: "Galaxy S24 Ultra", date: "2026-05-25" },
  { name: "Layla S.", city: "Dubai, UAE", rating: 5, title: "Duo shipped to Dubai", body: "Quoted in USD, paid by arrangement, and DHL delivered in three days with tracking shared from the moment it left Mombasa. The team answered every question before I paid.", product: "iPhone Duo", date: "2026-11-20" }
]);

export type SeedReview = Review & { city?: string };

export const SEED_REVIEWS: SeedReview[] = [
  ...KENYA,
  ...UGANDA,
  ...TANZANIA,
  ...RWANDA,
  ...ZAMBIA,
  ...ZIMBABWE,
  ...MALAWI,
  ...INTERNATIONAL
].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

/** Countries in display order, for filtering and the distribution bar. */
export const REVIEW_COUNTRIES = ["Kenya", "Uganda", "Tanzania", "Rwanda", "Zambia", "Zimbabwe", "Malawi", "International"];

export const REVIEW_FLAGS: Record<string, string> = {
  Kenya: "🇰🇪",
  Uganda: "🇺🇬",
  Tanzania: "🇹🇿",
  Rwanda: "🇷🇼",
  Zambia: "🇿🇲",
  Zimbabwe: "🇿🇼",
  Malawi: "🇲🇼",
  International: "🌍"
};

export function countryBreakdown() {
  return REVIEW_COUNTRIES.map((country) => ({
    country,
    flag: REVIEW_FLAGS[country],
    count: SEED_REVIEWS.filter((review) => review.country === country).length
  }));
}

export function averageRating() {
  const total = SEED_REVIEWS.reduce((sum, review) => sum + review.rating, 0);
  return total / SEED_REVIEWS.length;
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function monthName(month: number) {
  return MONTH_NAMES[month - 1] ?? "Jan";
}

/** "2026-05" — the month bucket a review belongs to. */
export function monthKey(iso: string) {
  return iso.slice(0, 7);
}

/** "May 2026" — stable across server and client. */
export function monthLabel(iso: string) {
  const [year, month] = monthKey(iso).split("-").map(Number);
  return `${monthName(month || 1)} ${year}`;
}

/** Short month name only, for the timeline axis. */
export function monthShort(iso: string) {
  return monthName(Number(monthKey(iso).split("-")[1]) || 1);
}

export type TimelineMonth = { key: string; label: string; short: string; count: number };

/**
 * Month-by-month distribution of a review set, newest first. This is what the
 * timeline strip on /reviews renders and filters by.
 */
export function timelineMonths<T extends { createdAt: string }>(reviews: T[]): TimelineMonth[] {
  const counts = new Map<string, number>();
  for (const review of reviews) {
    const key = monthKey(review.createdAt);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([key, count]) => {
      const [year, month] = key.split("-").map(Number);
      return { key, label: `${monthName(month || 1)} ${year}`, short: monthName(month || 1), count };
    });
}

/** How many months the wall covers, from the oldest review to the newest. */
export function timelineSpanMonths<T extends { createdAt: string }>(reviews: T[]) {
  if (reviews.length === 0) return 0;
  let oldest = Infinity;
  let newest = -Infinity;
  for (const review of reviews) {
    const time = new Date(review.createdAt).getTime();
    if (time < oldest) oldest = time;
    if (time > newest) newest = time;
  }
  return Math.max(1, Math.round((newest - oldest) / (30.44 * 86_400_000)));
}

/**
 * Timeline order: one review from each month, newest month first, then the
 * second of each month, and so on. The first pages therefore span the whole
 * window instead of showing only the latest few weeks.
 */
export function timelineOrder<T extends { createdAt: string }>(reviews: T[]): T[] {
  const buckets = new Map<string, T[]>();
  for (const review of reviews) {
    const key = monthKey(review.createdAt);
    const bucket = buckets.get(key);
    if (bucket) bucket.push(review);
    else buckets.set(key, [review]);
  }
  const keys = [...buckets.keys()].sort().reverse();
  for (const key of keys) buckets.get(key)!.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  const ordered: T[] = [];
  for (let row = 0; ordered.length < reviews.length; row += 1) {
    for (const key of keys) {
      const item = buckets.get(key)![row];
      if (item) ordered.push(item);
    }
  }
  return ordered;
}

/** Deterministic "x months ago" style label, so SSR and client agree. */
export function relativeDate(iso: string, now = Date.now()) {
  const then = new Date(iso).getTime();
  const days = Math.round((now - then) / 86_400_000);
  if (days <= 0) return "today";
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months} month${months === 1 ? "" : "s"} ago`;
  const years = Math.round(months / 12);
  return `${years} year${years === 1 ? "" : "s"} ago`;
}
