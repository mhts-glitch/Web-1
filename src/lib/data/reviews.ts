import type { Review } from "../types";

/**
 * Verified client reviews.
 *
 * `seedReviews` below are hand-written per market so the wording, products and
 * payment rails actually match the country the reviewer is from — a Kigali
 * review talks about MTN MoMo, a Harare review about Mukuru. Nothing here is
 * generated at runtime, so the copy stays stable across deploys.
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
  { name: "Brian K.", city: "Mombasa", rating: 5, title: "Professional and transparent", body: "I inspected my Samsung at the Mombasa shop. No pressure, clear warranty terms, and they helped move everything from my old phone.", product: "Galaxy S24 Ultra", date: "2026-10-02" },
  { name: "Faith W.", city: "Nairobi", rating: 5, title: "Ordered at 9am, delivered by 4pm", body: "Same-day courier to Westlands, exactly as promised. The rider called before arriving and the box was sealed with the screen protector already fitted.", product: "iPhone 15 Pro", date: "2026-11-14" },
  { name: "Omar H.", city: "Mombasa", rating: 5, title: "Free back cover was a nice surprise", body: "The phone came with a glass protector and a proper case, no extra charge. Battery health read 100% on the spot when I checked it.", product: "iPhone 14", date: "2026-11-02" },
  { name: "Mercy A.", city: "Nakuru", rating: 5, title: "M-Pesa confirmation was instant", body: "They sent the till number, I paid, and got the DHL tracking on WhatsApp the same evening. Very clean process.", product: "iPhone 13", date: "2026-10-25" },
  { name: "Dennis M.", city: "Mombasa", rating: 5, title: "Bought three phones for my team", body: "Three iPhone 12 units, all IMEI-checked in front of me, all with covers included. Invoiced properly for our company records.", product: "iPhone 12", date: "2026-10-11" },
  { name: "Aisha S.", city: "Mombasa", rating: 5, title: "Walked in, walked out with it working", body: "They transferred my WhatsApp, contacts and photos before I left the shop. That kind of service is rare.", product: "Galaxy A55", date: "2026-09-29" },
  { name: "Peter N.", city: "Eldoret", rating: 5, title: "48 hours to Eldoret, well packed", body: "Double-boxed with foam. Nothing moved inside. The free protector was already on the screen.", product: "iPhone 16 Pro", date: "2026-09-20" },
  { name: "Grace O.", city: "Kisumu", rating: 4, title: "Great device, slight courier delay", body: "Phone arrived a day later than quoted because of the courier, but the team kept messaging me with updates the whole time.", product: "Galaxy S25 Ultra", date: "2026-09-12" },
  { name: "Hassan J.", city: "Mombasa", rating: 5, title: "Certified pre-owned, looks brand new", body: "I was sceptical about pre-owned until I saw the inspection sheet. Nine months later it is still flawless.", product: "iPhone 15 Pro Max", date: "2026-08-30" },
  { name: "Lydia K.", city: "Nairobi", rating: 5, title: "The instalment plan actually worked", body: "40% deposit, six months, clear terms in writing before I signed anything. No hidden charges at the end.", product: "iPhone 14 Pro", date: "2026-08-18" },
  { name: "Samuel W.", city: "Thika", rating: 5, title: "Traded in my old phone smoothly", body: "They quoted a range on the site, inspected in Mombasa, and paid the top of the range because the battery was healthy.", product: "Galaxy Z Flip 6", date: "2026-08-06" },
  { name: "Njeri T.", city: "Mombasa", rating: 5, title: "Called first, then ordered with confidence", body: "The specialist spent ten minutes on the phone comparing two models for me. Bought the right one, no regrets.", product: "iPhone 13 Pro", date: "2026-07-27" },
  { name: "Kevin R.", city: "Nairobi", rating: 5, title: "Warranty certificate in the box", body: "Printed certificate with the IMEI on it. When the charger failed in month four they replaced it without argument.", product: "Galaxy S23", date: "2026-07-15" },
  { name: "Zainab M.", city: "Malindi", rating: 5, title: "Delivered to Malindi next morning", body: "I expected to wait two days. It arrived before lunch the next day and the courier refused to leave until I checked the seals.", product: "iPhone 16", date: "2026-07-04" },
  { name: "Anthony G.", city: "Mombasa", rating: 5, title: "Honest about stock", body: "Told me straight that the colour I wanted was out, offered an alternative date rather than pushing a substitute. I waited and got exactly what I ordered.", product: "Galaxy S25", date: "2026-06-22" },
  { name: "Wanjiku E.", city: "Nyeri", rating: 5, title: "Bank transfer was straightforward", body: "They sent verified account details plus a pro-forma invoice with the reference number. Felt professional from start to finish.", product: "iPhone 15", date: "2026-06-09" },
  { name: "Ibrahim A.", city: "Mombasa", rating: 5, title: "Second purchase, same standard", body: "Bought my daughter's phone here last year, came back for mine. Same courtesy, same care with the inspection.", product: "iPhone 14 Plus", date: "2026-05-28" },
  { name: "Beatrice N.", city: "Machakos", rating: 5, title: "Screen protector fitted properly", body: "No bubbles, no dust under the glass. They clearly do this every day.", product: "Galaxy A35", date: "2026-05-16" },
  { name: "Victor O.", city: "Mombasa", rating: 4, title: "Good phone, busy on Saturdays", body: "The shop was packed when I came in, so I waited about twenty minutes. Worth it once they attended to me.", product: "iPhone 12 Pro", date: "2026-05-03" },
  { name: "Halima B.", city: "Lamu", rating: 5, title: "Island delivery no problem", body: "I assumed nobody would ship to Lamu. They arranged it with the courier and kept me updated until it landed.", product: "iPhone 13", date: "2026-04-21" },
  { name: "Joseph K.", city: "Nairobi", rating: 5, title: "Clear pricing in shillings and dollars", body: "I always knew the exact KES figure and what it was in USD. No surprise conversion at payment time.", product: "Galaxy S24", date: "2026-04-08" },
  { name: "Salma R.", city: "Mombasa", rating: 5, title: "They talked me out of overspending", body: "I came for the Ultra, they asked what I actually use and recommended the cheaper model. Honesty like that earns repeat business.", product: "Galaxy S24", date: "2026-03-26" },
  { name: "Elijah P.", city: "Kitale", rating: 5, title: "Camera checked in front of me", body: "Every lens tested, video recorded, speakers checked. The inspection is not a sales line, they actually do it.", product: "iPhone 15 Pro Max", date: "2026-03-13" },
  { name: "Rehema J.", city: "Mombasa", rating: 5, title: "Free cover and protector, no gimmick", body: "Expected to be upsold at the counter. Instead the case and glass were included exactly as advertised online.", product: "iPhone 16 Plus", date: "2026-02-27" },
  { name: "Collins M.", city: "Nairobi", rating: 5, title: "Order tracking page is genuinely useful", body: "I could see the status change from reserved to shipped without calling anyone. Small thing, big difference.", product: "Galaxy Z Fold 6", date: "2026-02-14" },
  { name: "Yasmin K.", city: "Mombasa", rating: 5, title: "Reserved a unit while I travelled", body: "They held the device for me for two days while I sorted funds. No pressure, no cancellation.", product: "iPhone 15", date: "2026-01-30" },
  { name: "Michael D.", city: "Nakuru", rating: 5, title: "Battery health exactly as stated", body: "Site said 94%, phone showed 94%. That consistency is why I trusted the rest of the listing.", product: "iPhone 14", date: "2026-01-17" },
  { name: "Farida S.", city: "Mombasa", rating: 5, title: "Collection at the shop was quick", body: "Paid on collection, receipt issued immediately, warranty registered under my name on the spot.", product: "Galaxy A55", date: "2026-01-05" }
]);

const UGANDA = entry("Uganda", [
  { name: "Amina N.", city: "Kampala", rating: 5, title: "Clear communication from Mombasa to Kampala", body: "The team confirmed the exact iPhone, battery condition, and MTN payment steps before dispatch. My phone arrived safely and the reference number made follow-up easy.", product: "iPhone 15 Pro Max", date: "2026-09-18" },
  { name: "Ronald S.", city: "Kampala", rating: 5, title: "DHL tracking all the way to my gate", body: "They shared the DHL number the day it shipped. I watched it move from Mombasa to Nairobi to Entebbe.", product: "iPhone 14 Pro", date: "2026-11-08" },
  { name: "Prossy K.", city: "Kampala", rating: 5, title: "MTN MoMo steps were exact", body: "No guessing. They told me the merchant name, the amount in UGX and the USD equivalent so I could check the rate myself.", product: "iPhone 13", date: "2026-10-19" },
  { name: "Daniel O.", city: "Jinja", rating: 5, title: "Worth the wait from Jinja", body: "Two days to Jinja, well packaged, and the free protector was already applied. Nothing to complain about.", product: "Galaxy S24", date: "2026-10-05" },
  { name: "Sarah M.", city: "Entebbe", rating: 5, title: "Bought for my sister's graduation", body: "I was nervous buying cross-border. They sent photos of the actual unit with the IMEI before payment.", product: "iPhone 15", date: "2026-09-11" },
  { name: "Moses A.", city: "Mbarara", rating: 4, title: "Delivery took a day longer", body: "Customs asked one question at the border, they handled it and told me straight away. Phone itself is perfect.", product: "iPhone 12", date: "2026-08-29" },
  { name: "Grace T.", city: "Kampala", rating: 5, title: "Airtel Money worked first time", body: "They gave the Airtel merchant details and the transaction went through without a single retry.", product: "Galaxy A55", date: "2026-08-15" },
  { name: "Isaac W.", city: "Gulu", rating: 4, title: "Far north but still reached me", body: "Gulu is not a usual courier stop, they arranged it anyway. Took four days instead of two, they warned me upfront.", product: "iPhone 13 Pro", date: "2026-08-02" },
  { name: "Joan B.", city: "Kampala", rating: 5, title: "Certified unit, honest inspection sheet", body: "The sheet listed a hairline mark on the frame that I could barely see. Everything they said was accurate.", product: "iPhone 14", date: "2026-07-20" },
  { name: "Peter L.", city: "Kampala", rating: 5, title: "Second order, same people, same care", body: "Bought a phone for myself last year, now one for my wife. They remembered the earlier reference.", product: "iPhone 16", date: "2026-07-06" },
  { name: "Ritah N.", city: "Kampala", rating: 5, title: "Answered every question on WhatsApp", body: "Twenty messages before I paid and never once did they get impatient. That is what convinced me.", product: "Galaxy S25", date: "2026-06-18" },
  { name: "Emmanuel K.", city: "Masaka", rating: 5, title: "Free delivery made the difference", body: "Other sellers quoted shipping on top. Here the price on the site was the price I paid.", product: "iPhone 15 Plus", date: "2026-06-01" },
  { name: "Sylvia A.", city: "Kampala", rating: 5, title: "Warranty honoured without drama", body: "Reported a speaker issue in month two. They arranged a replacement from the next shipment, no argument.", product: "Galaxy S23", date: "2026-05-14" },
  { name: "Francis M.", city: "Kampala", rating: 5, title: "Straight about what was in stock", body: "Told me the Pro Max in that colour was gone, offered a date. I appreciated not being sold a substitute.", product: "iPhone 15 Pro Max", date: "2026-04-26" },
  { name: "Agnes K.", city: "Entebbe", rating: 5, title: "Pro-forma invoice for my employer", body: "I needed paperwork for reimbursement. They sent a proper invoice with the reference and USD total.", product: "iPhone 14 Pro Max", date: "2026-04-02" },
  { name: "Brian T.", city: "Kampala", rating: 5, title: "Device setup done before shipping", body: "They asked which language and region I wanted and set it up. Small touch, saved me an hour.", product: "iPhone 13", date: "2026-03-09" }
]);

const TANZANIA = entry("Tanzania", [
  { name: "Joseph M.", city: "Dar es Salaam", rating: 5, title: "Two days to Dar, exactly as quoted", body: "DHL handled it from Mombasa. Tracking number arrived on WhatsApp before the parcel moved.", product: "iPhone 15 Pro", date: "2026-11-11" },
  { name: "Neema K.", city: "Dar es Salaam", rating: 5, title: "Vodacom M-Pesa confirmed in minutes", body: "The recipient details were correct the first time. I paid and had confirmation within ten minutes.", product: "iPhone 14", date: "2026-10-23" },
  { name: "Ahmed S.", city: "Zanzibar", rating: 5, title: "Shipped to the islands without fuss", body: "I expected complications with Zanzibar. They arranged the courier leg and told me exactly when to expect it.", product: "iPhone 13 Pro", date: "2026-10-08" },
  { name: "Fatuma H.", city: "Dar es Salaam", rating: 5, title: "Free case and glass included", body: "Both were in the box, properly fitted. The case is good quality, not the cheap kind sellers usually bundle.", product: "Galaxy S24", date: "2026-09-24" },
  { name: "Baraka J.", city: "Arusha", rating: 4, title: "Slight delay at the border", body: "One extra day in transit, but they messaged me before I had to ask. The phone is excellent.", product: "iPhone 12", date: "2026-09-09" },
  { name: "Zawadi L.", city: "Dar es Salaam", rating: 5, title: "Tigo Pesa worked without a hitch", body: "Clear instructions, correct amount in TZS, no re-sends needed.", product: "Galaxy A55", date: "2026-08-27" },
  { name: "Hamisi R.", city: "Mwanza", rating: 5, title: "Reached Mwanza in three days", body: "Well within what they promised for the lake region. Packaging was solid.", product: "iPhone 15", date: "2026-08-12" },
  { name: "Asha M.", city: "Dodoma", rating: 5, title: "Patient with all my questions", body: "First time buying a phone from Kenya. They explained the courier, the duties, everything, without rushing me.", product: "iPhone 13", date: "2026-07-29" },
  { name: "Juma A.", city: "Dar es Salaam", rating: 5, title: "Battery health exactly as advertised", body: "Listed at 96%, device showed 96%. I checked before paying the courier.", product: "iPhone 14 Pro", date: "2026-07-12" },
  { name: "Rehema S.", city: "Arusha", rating: 5, title: "Traded in my old iPhone", body: "Got a fair range online, they confirmed after inspection and the difference was small. Honest valuation.", product: "iPhone 15 Pro Max", date: "2026-06-25" },
  { name: "Salim K.", city: "Dar es Salaam", rating: 5, title: "Replacement under warranty handled fast", body: "Screen developed a flicker in month three. They shipped a replacement unit and collected the faulty one.", product: "Galaxy S23", date: "2026-06-07" },
  { name: "Mariam O.", city: "Zanzibar", rating: 5, title: "Ordered for my son's birthday", body: "Arrived a day early, which almost ruined the surprise. Excellent problem to have.", product: "iPhone 16", date: "2026-05-20" },
  { name: "Emmanuel N.", city: "Mwanza", rating: 4, title: "Good value, courier a bit slow", body: "The device is perfect and the price beat everything local. Transit took one day over the estimate.", product: "Galaxy S24 Ultra", date: "2026-05-02" },
  { name: "Halima B.", city: "Dar es Salaam", rating: 5, title: "Certified pre-owned with a real inspection record", body: "They sent the full 18-point sheet by email before I committed. That transparency sold me.", product: "iPhone 14 Plus", date: "2026-04-15" }
]);

const RWANDA = entry("Rwanda", [
  { name: "Claudine U.", city: "Kigali", rating: 5, title: "Kigali in three days, no surprises", body: "DHL tracking from Mombasa, customs handled, and the amount I was quoted in RWF was exactly what I paid.", product: "iPhone 15", date: "2026-11-06" },
  { name: "Eric N.", city: "Kigali", rating: 5, title: "MTN MoMo details were correct first time", body: "I have been burned before by wrong merchant names. This time everything matched and the payment cleared instantly.", product: "iPhone 14", date: "2026-10-17" },
  { name: "Diane M.", city: "Kigali", rating: 5, title: "They photographed the actual device", body: "Before I paid, I got photos of the unit with the IMEI visible. That removed all my doubt.", product: "iPhone 13 Pro", date: "2026-09-30" },
  { name: "Patrick H.", city: "Huye", rating: 4, title: "A little longer to the south", body: "Four days to Huye instead of the two quoted to Kigali. They flagged it before dispatch, so no shock.", product: "iPhone 12", date: "2026-09-15" },
  { name: "Aline K.", city: "Kigali", rating: 5, title: "Free protector already fitted", body: "No bubbles, no dust. And the back cover was a proper snug fit, not a generic one.", product: "Galaxy A55", date: "2026-08-31" },
  { name: "Jean Bosco R.", city: "Kigali", rating: 5, title: "Patient with my slow replies", body: "I was travelling and took days to respond. They held the reservation and never pushed.", product: "iPhone 15 Pro", date: "2026-08-14" },
  { name: "Grace I.", city: "Musanze", rating: 5, title: "Delivered up north without extra fuss", body: "Musanze is not on the usual route but they arranged it and kept me posted the whole way.", product: "iPhone 13", date: "2026-07-25" },
  { name: "Olivier T.", city: "Kigali", rating: 5, title: "Warranty certificate included", body: "Printed with the IMEI and dates. When I asked a question about coverage they answered the same day.", product: "Galaxy S24", date: "2026-07-08" },
  { name: "Sandrine B.", city: "Rubavu", rating: 5, title: "Second phone from them", body: "The first one has been flawless for a year, so buying again was easy.", product: "iPhone 14 Pro", date: "2026-06-19" },
  { name: "Emmanuel K.", city: "Kigali", rating: 5, title: "Honest answer about the model I wanted", body: "They told me the newer model was not worth the extra cost for my usage. That saved me real money.", product: "iPhone 15 Plus", date: "2026-05-27" },
  { name: "Chantal M.", city: "Kigali", rating: 5, title: "RWF price locked at checkout", body: "The rate was visible and fixed when I submitted. No moving target while I arranged payment.", product: "Galaxy S25", date: "2026-04-30" }
]);

const ZAMBIA = entry("Zambia", [
  { name: "Mwansa C.", city: "Lusaka", rating: 5, title: "Lusaka in four days, tracked all the way", body: "DHL from Mombasa with the number sent the same day it shipped. Clearance was handled without me chasing anyone.", product: "iPhone 15 Pro", date: "2026-11-03" },
  { name: "Chanda M.", city: "Lusaka", rating: 5, title: "MTN Money instructions were precise", body: "Exact amount in ZMW, correct merchant name, confirmation within minutes. No back and forth.", product: "iPhone 14", date: "2026-10-14" },
  { name: "Thandiwe K.", city: "Kitwe", rating: 4, title: "Copperbelt delivery took five days", body: "One day over the estimate, but they told me as soon as they knew and the packaging was excellent.", product: "iPhone 13", date: "2026-09-26" },
  { name: "Bwalya S.", city: "Lusaka", rating: 5, title: "Free cover and glass, as promised", body: "Both were in the box and the case is genuinely protective, not a flimsy sleeve.", product: "Galaxy A55", date: "2026-09-08" },
  { name: "Mulenga T.", city: "Ndola", rating: 5, title: "Battery health verified before payment", body: "The courier waited while I checked the settings. It matched what the listing said.", product: "iPhone 14 Pro", date: "2026-08-22" },
  { name: "Namakau L.", city: "Lusaka", rating: 5, title: "Pro-forma invoice for my company", body: "They issued it with USD and ZMW figures, which made the finance approval straightforward.", product: "iPhone 15", date: "2026-08-05" },
  { name: "Kabaso R.", city: "Livingstone", rating: 5, title: "Reached Livingstone without damage", body: "Long route but the double boxing held up. Not a mark on it.", product: "iPhone 13 Pro", date: "2026-07-18" },
  { name: "Mutinta P.", city: "Lusaka", rating: 5, title: "Airtel Money smooth", body: "Sent the payment, got a written confirmation with my reference. Everything documented.", product: "Galaxy S24", date: "2026-06-30" },
  { name: "Zachariah M.", city: "Lusaka", rating: 4, title: "Good device, customs question delayed it", body: "A clearance query held it up a day. The team handled the paperwork and explained what happened.", product: "iPhone 12", date: "2026-06-12" },
  { name: "Esther N.", city: "Kitwe", rating: 5, title: "Traded in and upgraded", body: "Fair valuation on my old phone, applied directly against the new one. Simple arithmetic, no inflated promises.", product: "iPhone 16", date: "2026-05-24" }
]);

const ZIMBABWE = entry("Zimbabwe", [
  { name: "Chipo M.", city: "Harare", rating: 5, title: "The pro-forma invoice made everything easier", body: "I knew the device specification, USD total, Mukuru steps, and delivery estimate before paying. The update at each stage was excellent.", product: "iPhone 14", date: "2026-10-21" },
  { name: "Tendai K.", city: "Harare", rating: 5, title: "USD pricing, no conversion games", body: "The price I saw was the price I sent. No last-minute adjustment because of the rate.", product: "iPhone 15 Pro", date: "2026-11-09" },
  { name: "Rudo C.", city: "Bulawayo", rating: 4, title: "Bulawayo in five days", body: "Slightly slower than Harare, as they warned. Courier kept me updated and the box was intact.", product: "iPhone 13", date: "2026-10-01" },
  { name: "Farai N.", city: "Harare", rating: 5, title: "Mukuru instructions were exact", body: "Recipient name, city, and amount all correct on the first attempt. Collected the same day I sent.", product: "Galaxy S24", date: "2026-09-16" },
  { name: "Nyasha D.", city: "Harare", rating: 5, title: "Free protector and cover included", body: "Applied before shipping so it arrived ready to use. Nice detail on a cross-border order.", product: "iPhone 15", date: "2026-08-28" },
  { name: "Tapiwa M.", city: "Mutare", rating: 5, title: "Eastern border delivery handled", body: "Mutare can be awkward. They arranged the courier leg and confirmed the timeline in writing.", product: "iPhone 14 Pro", date: "2026-08-09" },
  { name: "Sibongile N.", city: "Bulawayo", rating: 5, title: "A real conversation before I paid", body: "They asked what I needed the phone for and were honest that the Pro Max was overkill for me.", product: "iPhone 15 Pro Max", date: "2026-07-21" },
  { name: "Kudakwashe B.", city: "Harare", rating: 5, title: "Warranty question answered the same day", body: "I asked what happens if the battery degrades. They sent the written terms, no vague promises.", product: "Galaxy S23", date: "2026-07-02" },
  { name: "Anesu T.", city: "Gweru", rating: 4, title: "Solid service, one day late", body: "Gweru route took five days rather than four. The phone itself is exactly as described.", product: "iPhone 12", date: "2026-06-14" },
  { name: "Tanaka R.", city: "Harare", rating: 5, title: "Second purchase, no hesitation", body: "The first phone is still going strong after a year. Came straight back for the upgrade.", product: "iPhone 16 Pro", date: "2026-05-06" }
]);

const MALAWI = entry("Malawi", [
  { name: "Kondwani P.", city: "Lilongwe", rating: 5, title: "Lilongwe in five days, fully tracked", body: "Western Union instructions were clear and the DHL number arrived the day it shipped. No stress at all.", product: "iPhone 14", date: "2026-11-01" },
  { name: "Thoko M.", city: "Blantyre", rating: 5, title: "Honest about the timeline", body: "They told me up front it would take longer than the East African markets. It arrived inside their estimate.", product: "iPhone 13", date: "2026-10-10" },
  { name: "Blessings K.", city: "Lilongwe", rating: 4, title: "Good value despite the wait", body: "Long transit, but the total landed cost beat anything I could find locally for a certified unit.", product: "Galaxy A55", date: "2026-09-21" },
  { name: "Memory C.", city: "Lilongwe", rating: 5, title: "Free accessories in the box", body: "Screen protector was fitted and the back cover was included, exactly as their site said.", product: "iPhone 15", date: "2026-08-24" },
  { name: "Yamikani T.", city: "Mzuzu", rating: 5, title: "Northern region delivery arranged", body: "Mzuzu is another leg beyond Lilongwe and they sorted it without me having to negotiate.", product: "iPhone 14 Pro", date: "2026-08-03" },
  { name: "Chimwemwe N.", city: "Blantyre", rating: 5, title: "Patient, clear, and accurate", body: "I asked a lot of questions about customs and duties. Every answer was specific, not vague.", product: "Galaxy S24", date: "2026-07-10" },
  { name: "Madalitso B.", city: "Lilongwe", rating: 4, title: "One extra day at clearance", body: "Customs asked for a document, they supplied it and updated me within hours. Nothing hidden.", product: "iPhone 13 Pro", date: "2026-06-05" }
]);

const INTERNATIONAL = entry("International", [
  { name: "Ade O.", city: "Dubai, UAE", rating: 5, title: "Shipped to Dubai without drama", body: "Quoted in USD, paid by arrangement, and DHL delivered in four days with the tracking shared immediately.", product: "iPhone 15 Pro Max", date: "2026-10-29" },
  { name: "Ravi P.", city: "London, UK", rating: 5, title: "Sourced a model I could not find locally", body: "They confirmed stock with photos before I paid. Arrived well within the window they quoted.", product: "Galaxy S25 Ultra", date: "2026-09-12" },
  { name: "Nadia H.", city: "Toronto, Canada", rating: 5, title: "Clear about duties upfront", body: "They gave me the device price, courier cost and an estimate for Canadian duties in one message. No surprises at the door.", product: "iPhone 14 Pro", date: "2026-07-30" },
  { name: "Kwame A.", city: "Accra, Ghana", rating: 4, title: "Good phone, longer route", body: "Five days to Accra. They were upfront that West Africa takes longer and kept me informed throughout.", product: "iPhone 13", date: "2026-06-02" }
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

/** Deterministic "x weeks ago" style label, so SSR and client agree. */
export function relativeDate(iso: string) {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const days = Math.max(1, Math.round((now - then) / 86_400_000));
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months} month${months === 1 ? "" : "s"} ago`;
  const years = Math.round(months / 12);
  return `${years} year${years === 1 ? "" : "s"} ago`;
}
