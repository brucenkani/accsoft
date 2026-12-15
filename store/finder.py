"""The "Find my system" helper: which of our systems suits which kind of business.

Every entry is one kind of business a visitor might type: its name, the words people use for it (tags), the system we
recommend first, the others worth a look, and how well the system fits:
  full     the system is built for this kind of business
  good     the books, billing, stock, payroll, tax and statements are all there; the day-to-day records that are particular
           to this trade (a booking calendar, a fleet list) are not, and the note says which
  partial  the accounts are fully covered, but a core workflow of this trade is not built yet. The note says so plainly.
The 'partial' entries are the list of things worth building next (python3 store/finder.py prints it).
Nothing here is shown unless the system really does what the note says: change a system and this list in the same commit.
Run `python3 store/finder.py` to check the data."""
import json, re

SYSTEMS = ['trading', 'production', 'projects', 'services', 'clinic', 'trust', 'hotel', 'school', 'npo', 'practices', 'group', 'erp']

# group id, heading, one line
GROUPS = [
 ('shops', 'Shops and trade', 'Anyone who buys goods and sells them on.'),
 ('food', 'Food and hospitality', 'Kitchens, bars, bakeries and places to stay.'),
 ('making', 'Making things', 'Factories, workshops and food producers.'),
 ('trades', 'Building and trades', 'Paid job by job, on site or in the workshop.'),
 ('pros', 'Professional and business services', 'Selling time, skill and expertise.'),
 ('health', 'Health and wellbeing', 'Patients, appointments and treatments.'),
 ('learn', 'Education, community and faith', 'Schools, charities, clubs and congregations.'),
 ('land', 'Property, transport and land', 'Rentals, vehicles, farms and mines.'),
 ('firms', 'Accountants and groups', 'Firms that keep other people\'s books, and the groups of companies they consolidate.'),
]

def T(name, group, primary, also, fit, tags, note=''):
    return dict(name=name, group=group, system=primary, also=also.split() if also else [], fit=fit, tags=[t.strip().lower() for t in tags.split(',') if t.strip()], note=note)

TYPES = [
 # ---- shops and trade
 T('Retail shop', 'shops', 'trading', '', 'full', 'shop, store, retailer, general dealer, spaza, tuck shop, convenience store, kiosk, corner shop, trading store, stall, boutique'),
 T('Supermarket or grocer', 'shops', 'trading', '', 'full', 'supermarket, grocery, grocer, minimarket, mini market, greengrocer, fruit and veg, fresh produce shop, cash and carry'),
 T('Clothing, shoe or fashion shop', 'shops', 'trading', '', 'full', 'clothes, clothing, apparel, fashion, boutique, shoes, footwear, garments, thrift, second hand, secondhand, bridal, accessories'),
 T('Hardware or building-supplies shop', 'shops', 'trading', 'projects', 'full', 'hardware, building materials, builders merchant, timber yard, paint shop, plumbing supplies, electrical supplies, tools shop, builders yard'),
 T('Electronics, phone or computer shop', 'shops', 'trading', '', 'full', 'electronics, phones, cell phone, mobile shop, computers, laptops, appliances, gadgets, repair shop, tech retailer'),
 T('Furniture or homeware store', 'shops', 'trading', '', 'full', 'furniture, homeware, home decor, appliances, bedding, carpets, flooring shop, kitchen store'),
 T('Bookshop, stationery or gift shop', 'shops', 'trading', '', 'full', 'bookshop, books, stationery, gifts, gift shop, toys, cards, craft shop, office supplies'),
 T('Liquor store or bottle shop', 'shops', 'trading', '', 'full', 'liquor, bottle store, bottle shop, wine shop, off licence, alcohol, drinks wholesaler'),
 T('Butchery or fresh-meat shop', 'shops', 'trading', 'production', 'good', 'butcher, butchery, meat, meat market, fishmonger, poultry shop, deli', 'Selling, stock and cash-up are covered. If you cut and pack for sale, Manufacturing can cost that as production.'),
 T('Cosmetics, beauty-products or health shop', 'shops', 'trading', '', 'full', 'cosmetics, beauty products, perfume, health store, vitamins, wellness shop, skincare shop, hair products'),
 T('Jewellery or watch shop', 'shops', 'trading', '', 'full', 'jewellery, jeweller, jewelry, watches, gold, gems, accessories shop'),
 T('Pet shop or agricultural supplies store', 'shops', 'trading', '', 'full', 'pet shop, pets, animal feed, feed store, farm supplies, agri shop, seeds, fertiliser, garden centre, nursery plants, plant nursery'),
 T('Car dealer or motor spares', 'shops', 'trading', 'projects', 'good', 'car dealer, motor dealer, used cars, vehicles, auto parts, spares, motor spares, tyres, tyre shop, motorcycle shop, bike shop', 'Vehicles and parts are stock items, sold by invoice or at the till. There is no vehicle history or service-reminder list.'),
 T('Wholesaler or distributor', 'shops', 'trading', 'erp', 'full', 'wholesale, wholesaler, distributor, distribution, supplier, stockist, bulk, reseller, dealer, agent, merchandiser, depot'),
 T('Importer or exporter', 'shops', 'trading', 'erp', 'full', 'import, importer, export, exporter, trading company, sourcing, freight forwarder goods, imports and exports', 'Your own currency, tax names and rates are set in the program, so it suits any country.'),
 T('Online shop or e-commerce seller', 'shops', 'trading', '', 'good', 'online shop, online store, e-commerce, ecommerce, webshop, web store, dropshipping, dropship, amazon seller, instagram shop, social selling', 'Sales, stock, cash and tax are covered. Orders are entered as invoices or till sales; there is no web-store connection.'),
 T('Market trader or street vendor', 'shops', 'trading', '', 'full', 'market trader, market stall, street vendor, hawker, flea market, vendor, itinerant trader, mobile shop, informal trader'),
 T('Multi-branch or franchise retailer', 'shops', 'trading', 'group', 'good', 'branches, chain, franchise, franchisee, multi branch, multiple shops, several outlets, retail chain', 'Stock is kept by warehouse and bin, so each branch can have its own. Companies that must be consolidated are covered by Group Accounting.'),
 T('Florist', 'shops', 'trading', '', 'full', 'florist, flowers, flower shop, bouquets, plants'),
 T('Fuel station or convenience forecourt', 'shops', 'trading', '', 'partial', 'fuel, filling station, petrol station, garage forecourt, gas station, convenience store forecourt', 'The shop till, stock and accounts are covered. There are no pump readings or tank dip reconciliation.'),
 # ---- food and hospitality
 T('Restaurant, cafe or takeaway', 'food', 'trading', '', 'partial', 'restaurant, cafe, coffee shop, takeaway, take away, fast food, diner, eatery, bistro, food truck, pizzeria, grill, canteen, tearoom', 'The till, stock, payroll and full accounts are covered. There are no table plans, kitchen tickets or recipe-costed menus.'),
 T('Bar, pub or tavern', 'food', 'trading', '', 'good', 'bar, pub, tavern, shebeen, nightclub, lounge, brewery taproom, cocktail bar, liquor bar, beer hall', 'Till, stock and cash-up are covered. There are no tabs by table or drinks-measure tracking.'),
 T('Caterer or events kitchen', 'food', 'production', 'services', 'good', 'catering, caterer, events catering, banquet, wedding food, outside catering, meal prep, meal delivery, hamper', 'Recipes can be costed as bills of materials and events invoiced as jobs. There are no menus or guest lists.'),
 T('Bakery', 'food', 'production', 'trading', 'full', 'bakery, baker, bread, cakes, pastry, patisserie, confectionery, cupcakes, biscuits, pies'),
 T('Food or drink maker', 'food', 'production', '', 'full', 'food manufacturer, food producer, juice, sauces, spices, brewery, distillery, winery, water bottling, snacks, canning, packaged food, jams, honey, coffee roaster, ice cream'),
 T('Hotel, guesthouse, lodge or Airbnb host', 'food', 'hotel', 'trading', 'full', 'hotel, guesthouse, guest house, lodge, b&b, bed and breakfast, airbnb, airbnb host, self catering, self-catering, holiday rental, motel, backpackers, hostel, resort, chalet, guest lodge, accommodation, rooms to let, boutique hotel, camp site, campsite'),
 T('Event planner or venue hire', 'food', 'services', 'projects', 'good', 'events, event planner, wedding planner, venue, hall hire, party hire, equipment hire, marquee, decor hire', 'Quotes, invoices and event costing are covered. There is no booking calendar.'),
 # ---- making things
 T('Factory or manufacturer', 'making', 'production', 'erp', 'full', 'factory, manufacturer, manufacturing, production, plant, mill, producer, assembly, industrial, light industry, made in'),
 T('Workshop, fabricator or welder', 'making', 'production', 'projects', 'full', 'workshop, fabrication, fabricator, welding, welder, metalwork, steel, engineering workshop, machine shop, foundry, sheet metal, cnc'),
 T('Furniture maker or joinery', 'making', 'production', '', 'full', 'carpenter, carpentry, joinery, joiner, cabinet maker, furniture maker, woodwork, sawmill, timber, pallets, shopfitter'),
 T('Clothing, textile or tailoring business', 'making', 'production', '', 'full', 'tailor, tailoring, seamstress, garment factory, textile, clothing manufacturer, uniforms, embroidery, screen printing, dressmaker, knitwear'),
 T('Printer, signage or packaging maker', 'making', 'production', '', 'full', 'printer, printing, print shop, signage, signs, packaging, labels, banners, branding, promotional items, stickers, boxes'),
 T('Cosmetics, soap, chemical or plastics maker', 'making', 'production', '', 'full', 'soap, cosmetics maker, candles, chemicals, cleaning products, plastics, paint maker, detergent, fertiliser maker, rubber, resin'),
 T('Building-materials maker', 'making', 'production', '', 'full', 'bricks, blocks, concrete, cement products, paving, tiles, roof tiles, ready mix, aggregates, precast, glass, windows maker'),
 T('Craft, artisan or jewellery maker', 'making', 'production', 'trading', 'good', 'craft, crafts, artisan, handmade, potter, ceramics, leather, jewellery maker, art studio, designer maker, small batch', 'Materials, making and selling are covered. Items are costed per work order, not per one-off piece.'),
 T('Recycling or waste-processing business', 'making', 'production', 'trading', 'good', 'recycling, recycler, scrap, scrap metal, waste, waste processing, salvage, composting, plastic recycling', 'Buying in, processing and selling are covered. There are no weighbridge tickets.'),
 T('Laundry or dry cleaner', 'making', 'services', 'trading', 'good', 'laundry, laundromat, dry cleaner, dry cleaning, linen, linen hire, ironing, car wash', 'Invoices, a till for walk-ins, stock and payroll are covered. There are no ticket tags per garment.'),
 # ---- building and trades
 T('Builder or construction contractor', 'trades', 'projects', '', 'full', 'builder, we build houses, build houses, house builder, building houses, construction, contractor, building contractor, general contractor, developer builds, renovations, civil works, roads, earthworks, bricklayer'),
 T('Engineering or installation contractor', 'trades', 'projects', '', 'full', 'engineering contractor, electrical contractor, mechanical contractor, hvac, installer, installation, solar installer, solar, aircon, air conditioning, fire protection, lifts, plant hire contractor, borehole'),
 T('Electrician, plumber or handyman', 'trades', 'projects', 'services', 'full', 'electrician, plumber, plumbing, handyman, painter, roofing, roofer, tiler, glazier, carpenter contractor, locksmith, pest control, maintenance, repairs, odd jobs'),
 T('Mining or field-services contractor', 'trades', 'projects', '', 'full', 'mining services, mining contractor, drilling, blasting, quarry, field services, oil and gas services, surveying contractor, haulage mining, exploration'),
 T('Motor mechanic, garage or panel beater', 'trades', 'projects', 'trading', 'good', 'mechanic, garage, workshop motor, panel beater, auto electrician, tyre fitter, car repair, vehicle service, spray painter, truck workshop', 'Each repair is a job with parts and labour costed against it. There is no vehicle register or service-reminder list.'),
 T('Landscaper or gardening contractor', 'trades', 'projects', 'services', 'good', 'landscaping, landscaper, gardening, garden services, lawn, irrigation, tree felling, pool, swimming pool, paving contractor', 'Quote, cost and bill each job. There is no route or crew schedule.'),
 T('Interior designer or renovation business', 'trades', 'projects', 'services', 'good', 'interior design, interior designer, renovation, fit out, shopfitting, kitchens, bathrooms, decor, curtains, upholstery'),
 T('Photographer, videographer or film crew', 'trades', 'projects', 'services', 'good', 'photographer, photography, videographer, video, film, production house, studio, drone, audio visual, av hire, wedding photographer', 'Each shoot or production can be costed as a job. There is no gear or booking calendar.'),
 T('Property developer', 'trades', 'projects', 'group', 'good', 'property developer, developer, development, housing development, real estate developer, subdivision', 'Costs and billing are tracked per development. Sales of units are invoiced; there is no unit-by-unit sales register.'),
 # ---- professional and business services
 T('Consultant, freelancer or sole trader', 'pros', 'services', '', 'full', 'consultant, consulting, freelancer, freelance, sole trader, sole proprietor, self employed, one person business, coach, business coach, contractor individual, virtual assistant, trainer, side business, startup'),
 T('Marketing, advertising or design agency', 'pros', 'services', 'projects', 'full', 'marketing, advertising, agency, creative agency, design agency, branding, graphic design, pr, public relations, web design, social media, media company, publishing'),
 T('Software, IT or web company', 'pros', 'services', '', 'good', 'software, software company, software developer, it company, it services, web developer, app developer, saas, tech, technology, managed services, computer repair services, startup tech, hosting, cyber security', 'Quotes, invoices, projects and payroll are covered. There is no automatic subscription billing or card collection.'),
 T('Engineering, architecture or surveying firm', 'pros', 'services', 'projects', 'full', 'architect, architecture, engineer, engineering consultants, quantity surveyor, land surveyor, town planner, consulting engineers, project manager, environmental consultant'),
 T('Law firm or attorneys', 'pros', 'trust', 'services', 'full', 'law firm, lawyer, lawyers, attorney, attorneys, legal, advocate, conveyancer, conveyancing, notary, notaries, legal practice, solicitors, solicitor, barrister, law practice, legal services, attorneys at law, trust account, client trust account, client money, attorney trust'),
 T('Recruitment or staffing agency', 'pros', 'services', '', 'good', 'recruitment, recruiter, staffing, labour broker, labour hire, employment agency, hr consultancy, headhunter, payroll bureau staff', 'Invoicing, payroll and expense claims are covered. Placements and candidates are not tracked.'),
 T('Cleaning, security or facilities company', 'pros', 'services', 'projects', 'good', 'cleaning company, cleaning, security company, security guards, facilities management, janitorial, fumigation, pest services, office cleaning, guarding', 'Contracts, invoices, payroll and a contracts register are covered. There are no shift rosters.'),
 T('Insurance broker or financial adviser', 'pros', 'services', '', 'good', 'insurance broker, broker, financial adviser, financial planner, wealth manager, independent financial adviser, ifa, mortgage broker, loan broker, commission earner'),
 T('Real-estate or letting agent', 'pros', 'trust', 'services', 'good', 'estate agent, real estate agent, realtor, letting agent, property agent, property manager, property management, managing agent, rental agent', 'Money held for owners and tenants is kept in a trust ledger for each matter, and commission is billed as a fee note. There are no property or tenancy records and no rental statements.'),
 T('Escrow, collection or payment-holding agent', 'pros', 'trust', 'services', 'good', 'escrow, escrow agent, debt collector, debt collection, collection agency, collections, stakeholder, holding client funds, client funds, trust funds, deposit holder, bailiff, sheriff', 'Money held for each party is kept in its own ledger and can never be overdrawn, and fees are moved out against a fee note.'),
 T('Training, tutoring or driving school', 'pros', 'services', 'npo', 'good', 'training, trainer, training provider, tutor, tutoring, driving school, language school, coaching school, courses, short courses, music lessons, dance school, online courses', 'Fees are invoiced and statements sent. There are no learner records or class lists.'),
 T('Travel agent or tour operator', 'pros', 'services', '', 'good', 'travel agent, travel agency, tour operator, tours, safari, tourism, tour guide, booking agent, ticketing', 'Quotes, invoices, supplier bills and costing per trip are covered. There are no itineraries or bookings.'),
 T('Funeral parlour', 'pros', 'services', 'trading', 'good', 'funeral, funeral parlour, funeral home, undertaker, burial, mortuary, cremation, tombstones, memorial'),
 T('Content creator or online-course seller', 'pros', 'services', '', 'good', 'content creator, youtuber, influencer, blogger, podcaster, online course, digital products, creator, streamer, newsletter, author, writer, musician, artist, band', 'Invoices, receipts, expenses and tax are covered. Platform payouts are entered as receipts.'),
 T('Gym, fitness or sports studio', 'pros', 'services', 'npo', 'good', 'gym, fitness, yoga, pilates, crossfit, personal trainer, sports academy, martial arts, dance studio, health club, swimming school', 'Invoicing and accounts are covered. There are no member check-ins or class bookings.'),
 T('Hair, beauty or wellness salon', 'pros', 'services', 'clinic', 'good', 'salon, hair salon, barber, barber shop, barbershop, hairdresser, beauty, beauty salon, nails, nail bar, spa, massage, tattoo, makeup artist, lashes, aesthetics, day spa', 'Invoices, a cash book, stock and payroll are covered. For an appointment book and visit billing, Healthcare and Clinics has them and its words and fields can be changed to suit.'),
 T('Courier, logistics or transport company', 'pros', 'services', 'projects', 'partial', 'courier, logistics, transport, trucking, haulage, freight, taxi, bus company, shuttle, delivery, car hire, vehicle rental, fleet, removals, moving company, shipping agent', 'Invoicing, payroll, expenses and fixed assets (vehicles) are covered. There are no trips, driver logs, fuel records or vehicle maintenance schedules.'),
 # ---- health and wellbeing
 T('Doctor or medical practice', 'health', 'clinic', '', 'full', 'doctor, gp, general practitioner, medical practice, physician, clinic, family doctor, specialist, paediatrician, surgeon, maternity clinic, medical centre, urgent care, telemedicine'),
 T('Dentist or dental practice', 'health', 'clinic', '', 'full', 'dentist, dental, dental practice, orthodontist, dental clinic, oral hygiene, dental surgery'),
 T('Physiotherapist, chiropractor or therapist', 'health', 'clinic', '', 'full', 'physio, physiotherapist, chiropractor, occupational therapist, speech therapist, psychologist, counsellor, counselling, therapist, osteopath, podiatrist, dietitian, nutritionist, acupuncture'),
 T('Pharmacy', 'health', 'clinic', 'trading', 'full', 'pharmacy, chemist, drugstore, dispensary, pharmacist, medicine shop, medical supplies, dispensing'),
 T('Optician or optometrist', 'health', 'clinic', 'trading', 'good', 'optician, optometrist, eye clinic, eyewear, spectacles, glasses, contact lenses, opticians', 'Patients, visits and claims are covered; frames and lenses are stock items sold on the same account.'),
 T('Veterinary clinic', 'health', 'clinic', '', 'good', 'vet, veterinary, veterinarian, animal clinic, animal hospital, pet clinic, vet practice, animal health, dog groomer', 'Visits, medicine batches and billing work the same. Patients are people; their words and fields can be changed to suit animals.'),
 T('Medical lab or diagnostic centre', 'health', 'clinic', '', 'good', 'laboratory, medical lab, pathology, radiology, diagnostic centre, x-ray, scan centre, imaging, blood tests, diagnostics', 'Visits, claims and fees are covered. There are no sample or result records.'),
 T('Care home, hospice or nursing home', 'health', 'clinic', 'npo', 'partial', 'care home, nursing home, old age home, retirement home, hospice, assisted living, frail care, children\'s home, rehabilitation centre, orphanage', 'Fees, claims, medicines, payroll and accounts are covered. There are no resident, room or bed records.'),
 T('Hospital or day clinic', 'health', 'clinic', 'erp', 'good', 'hospital, day hospital, private hospital, day clinic, surgery centre, polyclinic, community clinic', 'Patients, appointments, claims, medicines and practitioner fee shares are covered. Wards and beds are not tracked.'),
 # ---- education, community and faith
 T('School, college or nursery', 'learn', 'school', 'services', 'full', 'school, private school, college, university, nursery, creche, preschool, kindergarten, day care, daycare, after care, academy, tertiary, institute, montessori, tutoring centre, tuition centre, training school, driving school, music school, language school'),
 T('Charity, NGO or foundation', 'learn', 'npo', '', 'full', 'charity, ngo, non profit, nonprofit, non-profit, foundation, trust, nonprofit organisation, npo, npc, ngos, aid organisation, fundraiser, donations, grants, community organisation'),
 T('Church, mosque, temple or ministry', 'learn', 'npo', '', 'full', 'church, mosque, temple, synagogue, ministry, congregation, parish, fellowship, faith, religious organisation, pastor, imam, tithes, offerings, diocese'),
 T('Club, society or association', 'learn', 'npo', '', 'full', 'club, society, association, sports club, golf club, social club, rotary, lions, scouts, guild, members club, members, membership, alumni, burial society, stokvel club'),
 T('Body corporate or homeowners\' association', 'learn', 'npo', '', 'full', 'body corporate, homeowners association, hoa, residents association, sectional title, estate management, levy, levies, apartment block, community scheme, property owners association, complex'),
 T('Trade union or professional body', 'learn', 'npo', '', 'full', 'trade union, union, professional body, chamber of commerce, industry association, institute members, regulator members, federation, council'),
 T('Cooperative or community enterprise', 'learn', 'npo', 'services', 'good', 'cooperative, co-operative, co-op, savings group, village bank, community enterprise, social enterprise, farmers group, women\'s group, community project', 'Members, contributions, funds and statements are covered. Loans to members are not tracked individually.'),
 T('School board, PTA or youth organisation', 'learn', 'npo', '', 'full', 'pta, parent teacher association, school governing body, youth group, youth organisation, student union, sports league, youth club'),
 # ---- property, transport and land
 T('Landlord or property owner', 'land', 'services', 'group', 'good', 'landlord, property owner, rental property, rentals, property investor, property company, buy to let, investment property, flats to let, commercial property, lessor, letting', 'Rent is invoiced and leases and investment property are in the asset register. There are no tenant ledgers by unit or deposit accounts.'),
 T('Farm or agribusiness', 'land', 'production', 'trading', 'good', 'farm, farmer, farming, agriculture, agribusiness, crops, maize, vegetables, orchard, livestock, cattle, poultry, dairy, piggery, goat, egg farm, fish farm, aquaculture, horticulture, plantation, smallholder', 'Costs, sales, stock, payroll and assets are covered, and biological assets are valued in the statements (IAS 41). Field, herd and flock costing are not built in.'),
 T('Agro-processor, mill or packhouse', 'land', 'production', 'trading', 'full', 'agro processing, agroprocessing, milling, maize mill, flour mill, packhouse, oil press, abattoir, cold storage, fruit processing, grain handling, sawmill, tea, coffee processing'),
 T('Small mine or quarry', 'land', 'production', 'projects', 'good', 'mine, mining, small scale mining, quarry, sand, gravel, gold mining, gemstones, coal, minerals, aggregates quarry', 'Production costing, stock, payroll and statements are covered. There are no ore, grade or stockpile records.'),
 T('Forestry or fishing business', 'land', 'production', '', 'good', 'forestry, timber plantation, logging, fishing, fisheries, fish processing, trawler, sawlogs, charcoal', 'Costs, sales, stock and biological assets are covered. There are no catch or harvest logs.'),
 T('Airtime, data or mobile-money reseller', 'land', 'trading', '', 'good', 'airtime, data reseller, vouchers, mobile money agent, prepaid, electricity vouchers, bill payments, agent banking', 'Stock, sales and cash are covered. Float and agent commissions are entered by you.'),
 # ---- accountants and groups
 T('Accounting, bookkeeping or tax practice', 'firms', 'practices', '', 'full', 'accountant, accounting firm, bookkeeper, bookkeeping, tax practitioner, tax consultant, chartered accountant, cpa, ca, accounting practice, payroll bureau, accounting services, tax preparer, sole practitioner accountant'),
 T('Audit or review firm', 'firms', 'practices', '', 'full', 'auditor, audit firm, audit, reviewer, independent review, assurance, external audit, internal audit, reviewing accountant, compilation'),
 T('Company secretary or fiduciary firm', 'firms', 'practices', '', 'full', 'company secretary, secretarial, corporate services, fiduciary, trust company, registered office, statutory records, share register, corporate secretarial'),
 T('Holding company or group of companies', 'firms', 'group', '', 'full', 'holding company, holdings, group, group of companies, several companies, multiple companies, many companies, companies i own, subsidiaries, consolidation, consolidated, conglomerate, parent company, investment holding, associates, joint venture, group accounts, family business group'),
 T('Mixed business: goods, making and jobs', 'firms', 'erp', '', 'full', 'mixed business, several businesses, several activities, many activities, do a bit of everything, shop and workshop, trade and manufacture, everything, all in one, one ledger, diversified, multiple activities, not sure, all-in-one, erp, a bit of everything', 'If you sell goods, make things and do jobs in one company, the All-in-One puts them on one ledger.'),
 T('Student or learner of accounting', 'firms', 'practices', 'services', 'good', 'student, learner, accounting student, trainee accountant, articles, learning accounting, practice company, teacher accounting', 'Every system includes a live demo company to practise on, and a free demo can be opened before you buy.'),
]

# words people use for what a business does, added to every type of that system so that "we make chairs" finds a maker
INTENT = {'trading': 'sell, selling, resell, buy and sell, retail, stock and sell', 'production': 'make, making, made, manufacture, produce, we make',
          'projects': 'jobs, quotes and jobs, contracts, contracting, site work', 'clinic': 'patients, treat patients, appointments, consultations', 'school': 'students, pupils, learners, fees, term, classes, parents', 'hotel': 'rooms, guests, bookings, reservations, stay, accommodation', 'trust': 'trust account, client money, matters, client funds, hold money for clients',
          'npo': 'donations, members, grants, fundraising', 'practices': 'clients books, other people\'s books, clients accounts', 'group': 'subsidiaries, own companies, consolidate'}
for _t in TYPES:
    for _g in INTENT.get(_t['system'], '').split(','):
        _g = _g.strip().lower()
        if _g and _g not in _t['tags']: _t['tags'].append(_g)

TAGLINE_FIT = {'full': 'Built for this', 'good': 'Fits well', 'partial': 'Covers your accounts'}

def _norm(s):
    return re.sub(r'[^a-z0-9& ]+', ' ', s.lower().replace('-', ' ')).strip()

def data():
    return dict(systems=SYSTEMS, groups=[dict(id=g, name=n, blurb=b) for g, n, b in GROUPS], fit=TAGLINE_FIT,
                types=[dict(id=i, name=t['name'], group=t['group'], system=t['system'], also=t['also'], fit=t['fit'], tags=t['tags'], note=t['note']) for i, t in enumerate(TYPES)])

def check():
    names = set(); problems = []
    gids = {g for g, _, _ in GROUPS}
    for t in TYPES:
        if t['name'] in names: problems.append('duplicate name: ' + t['name'])
        names.add(t['name'])
        if t['group'] not in gids: problems.append('unknown group: ' + t['name'])
        if t['system'] not in SYSTEMS: problems.append('unknown system: ' + t['name'])
        for a in t['also']:
            if a not in SYSTEMS or a == t['system']: problems.append('bad also: ' + t['name'] + ' ' + a)
        if t['fit'] not in TAGLINE_FIT: problems.append('bad fit: ' + t['name'])
        if t['fit'] == 'partial' and not t['note']: problems.append('partial without note: ' + t['name'])
        if len(t['tags']) < 3: problems.append('few tags: ' + t['name'])
    seen = {}
    for t in TYPES:
        for g in t['tags']:
            seen.setdefault(g, set()).add(t['system'])
    return problems

if __name__ == '__main__':
    pr = check()
    print(len(TYPES), 'business types,', sum(len(t['tags']) for t in TYPES), 'tags')
    for f in ('full', 'good', 'partial'): print(f'  {f}: {sum(1 for t in TYPES if t["fit"] == f)}')
    for s in SYSTEMS: print(f'  {s:11}{sum(1 for t in TYPES if t["system"] == s)} recommended first')
    print('\nPartly covered (worth building next):')
    for t in TYPES:
        if t['fit'] == 'partial': print(' -', t['name'] + ':', t['note'])
    print('\nPROBLEMS' if pr else '\nOK'); [print(' ', p) for p in pr]
    raise SystemExit(1 if pr else 0)
