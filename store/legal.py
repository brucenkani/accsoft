"""Legal pages of the store: privacy policy, terms of use, refund policy, cookie policy. Content only; build_site.py renders it.

Every statement about what the site does must stay true to the code: the tables in api/lib.php, the cookies set in
api/portal.php and api/admin.php, the storage used by store.js and the builder, and what the desktop program sends when it
activates. If any of those change, change these pages and VERSION in the same commit.

DRAFT: written to cover South African law (the seller's home), the EU and UK (GDPR, ePrivacy, consumer rights for digital
content) and the United States (state privacy laws, conspicuous warranty disclaimers). It has not been reviewed by a lawyer."""

VERSION = '2026-12-10'          # recorded with each order as the terms the buyer accepted
UPDATED = '10 December 2026'
SUPPORT_KEEP_YEARS = 2          # closed support requests are deleted after this (api/lib.php sweep)

PAGES = [('privacy', 'Privacy policy'), ('terms', 'Terms of use'), ('refunds', 'Refund policy'), ('cookies', 'Cookie policy')]

def T(heads, rows):
    return (f'<div class="lt" role="table" style="--n:{len(heads)}"><div class="lt-h" role="row">' + ''.join(f'<span role="columnheader">{h}</span>' for h in heads) + '</div>'
            + ''.join('<div class="lt-r" role="row">' + ''.join(f'<span role="cell" data-l="{heads[i]}">{c}</span>' for i, c in enumerate(r)) + '</div>' for r in rows) + '</div>')

def privacy(S):
    n, o, m = S['name'], S['owner'], S['email']
    return dict(
     lead=f'{n} sells software that runs on your own computer. That shapes this policy: your accounting records never reach us, there are no customer accounts, and the site uses no cookies and no advertising trackers. It counts visits in a way that cannot identify you.',
     sections=[
      ('short', 'The short version', f"""<ul>
<li>To sell you a licence we keep the name the licence is made out to, your email address and a record of the order. For a monthly rental we also keep the dates it is paid to and the reference Paystack gives the subscription.</li>
<li>Card and bank details go to Paystack, the payment provider. We never see or store them.</li>
<li>When the program is activated it sends your licence key, a random installation ID and the computer's name. It sends nothing about your business or your books.</li>
<li>We do not sell personal information, share it for advertising, build profiles or send marketing email.</li>
<li>You can ask for a copy of your information, have it corrected or have it deleted by writing to <a href="mailto:{m}">{m}</a>.</li></ul>"""),
      ('who', 'Who is responsible', f"""<p>{n} is a store of {o}, a company registered in South Africa. {o} decides how and why the information below is used, which makes it the controller under the EU and UK General Data Protection Regulation and the responsible party under South Africa's Protection of Personal Information Act.</p>
<p>Contact for anything in this policy: <a href="mailto:{m}">{m}</a>.{(' Postal address: ' + S['address'] + '.') if S.get('address') else ''}</p>"""),
      ('what', 'What is collected, why, and for how long', "<p>The legal basis column is for readers in the European Economic Area and the United Kingdom, where the law requires one to be stated.</p>" + T(
        ('When', 'What', 'Why', 'Legal basis', 'Kept for'), [
        ('You visit the site', 'The web server records your IP address, browser type and the pages requested, as every web server does.', 'To deliver the pages and keep the site secure.', 'Legitimate interest in running a secure site.', 'The hosting provider\'s standard log period.'),
        ('You use a form that could be abused (checkout, licence activation, support, portal sign-in)', 'Your IP address and which form it was.', 'To stop key guessing and automated abuse by limiting repeated tries.', 'Legitimate interest in preventing fraud and abuse.', '24 hours, then deleted automatically.'),
        ('You buy', 'The name the licence is made out to, your email address, the product, amount, currency, date, Paystack payment reference, the licence key issued (for a purchase to own), for a rental the Paystack customer and subscription references and the date the rental is paid to, and the version of the terms you accepted.', 'To issue and deliver the licence, let you download and reactivate it later, answer support requests, and keep the accounting records the law requires.', 'Performance of the contract with you; legal obligation for tax and accounting records.', 'For as long as the licence can be used, and at least five years for tax records.'),
        ('You pay', 'Card or bank details are entered on Paystack\'s own form. We receive only the payment reference, amount, currency, your email address and whether the payment succeeded. For a rental, Paystack also tells us each monthly payment and whether you cancelled.', 'To confirm payment before a licence is issued.', 'Performance of the contract.', 'With the order record.'),
        ('You activate the program on a computer', 'The licence key, a random ID the program creates for that installation, and the computer\'s name. The program and Windows version are sent with the request and are not stored.', 'To make the licence out to that computer and count computers against the limit on the licence.', 'Performance of the contract.', 'Until you or we remove the computer from the licence, or the order is erased.'),
        ('The program checks for an update', 'A plain request for the latest version number. No licence or personal details are sent; the server sees the IP address, as for any visit.', 'To tell you when a corrected version is available.', 'Legitimate interest in keeping the software working.', 'As for site visits.'),
        ('You ask for support', 'The subject and text of your request, the program version if you give it, the email address for the reply, and our replies.', 'To solve the problem you reported.', 'Performance of the contract.', f'{SUPPORT_KEEP_YEARS} years after the request is closed, then deleted automatically.'),
        ('You sign in to the portal with a licence key', 'A sign-in session linked to your order, held in one cookie.', 'To show your products, keys, downloads and requests without an account.', 'Performance of the contract.', 'Until you sign out, 30 minutes without use, or 4 hours at most.'),
        ('You email us', 'Your address and whatever you write.', 'To answer you.', 'Legitimate interest in answering enquiries.', 'Up to two years after the last message.'),
       ]) + f"""<p>Information is collected from you directly, and from Paystack when it confirms your payment. If you do not give a name and email address, a licence cannot be issued.</p>"""),
      ('stats', 'Visit statistics', f"""<p>To learn which pages help visitors and where they stop before buying, the site counts visits itself, on its own server. When a page opens, or when you reach a step of the checkout (for example, you open the checkout, tick the terms box, or press Pay), your browser sends a short message that holds: the page address; the website or advert link you came from; your device type, browser name and language; and, for a few pages, the time spent and how far down you read. The country is worked out from your IP address and only the two-letter country code is kept.</p>
<p><b>What is not kept.</b> Your IP address is not stored. No cookie is set and nothing is saved in your browser for this. To count a visit once a day, the server makes a one-way code from your IP address and browser details mixed with a secret that is replaced every day; yesterday's secret is deleted, so the code cannot be turned back into you or matched with another day. Nothing you type (name, email, payment details) is part of these messages. Visits by signed-in staff and by search-engine robots are not counted, and browsers that send a "Do Not Track" or Global Privacy Control signal are not counted at all.</p>
<p><b>Why and how long.</b> Our legitimate interest in running and improving the store, and in knowing whether paid advertising works. These records are deleted after 400 days. A completed purchase is linked to the visit that made it only on the same day, through the same one-way code. Country lookup uses IP-to-country data by <a href="https://db-ip.com">DB-IP.com</a>.</p>"""),
      ('link', 'Email me the link', f"""<p>On a phone, the home page offers to email you the link to a system so you can open it on your computer. The address you type is used once, to send that email. It is not stored, not added to any list and not used for anything else. Hosting and email providers carry the message.</p>"""),
      ('web', 'The web version', f"""<p>A monthly rental gives you one company in your browser, at the web address shown in your purchase email. This is the one place where your accounting data is held on our server.</p>
<ul><li><b>What is held.</b> The email address you signed up with, a one-way scrambled form of your password (we cannot read it), and the company you keep there: its books, customers, invoices and everything else you enter. We do not read or use that data, and look at it only if you ask us to help with a fault. It is not used for advertising or sold.</li>
<li><b>Where.</b> On the web hosting service we use for this store. A cookie that keeps you signed in is set when you sign in. It is used for nothing else.</li>
<li><b>Copies.</b> A copy of every company is kept each day for 30 days, so that a fault or a mistake can be put right. You can download your whole company at any time from the web version and keep it on your own computer.</li>
<li><b>If you cancel.</b> When the rental ends, the company stays on the web version as view only, and you can still download it. A company you delete is kept for 30 days in case you change your mind, then erased. Write to <a href="mailto:{m}">{m}</a> and we will erase the company and your sign-in at once.</li>
<li><b>Your responsibility.</b> Choose a long password that you use nowhere else. If you record information about other people, such as employees or customers, you are responsible for it under the laws that apply to you.</li></ul>"""),
      ('not', 'What is not collected', f"""<ul>
<li><b>Your accounting data in the Windows programs.</b> Companies, customers, employees, payroll, invoices and everything else entered in a tool stay on your own computer or server. The programs do not upload them and {n} cannot read them. The web version is different, and is described under "The web version" above.</li>
<li><b>Live demo data.</b> The demos run inside your browser. What you type is kept in your browser's own storage on your device and is never sent to us.</li>
<li><b>Tracking and profiling.</b> There are no advertising pixels, social media plugins, third-party analytics services or cross-site trackers on this site, and no profile of you is built. The only counting is the anonymous visit statistics described above. Fonts are served from this site, not from a third party.</li>
<li><b>Sensitive information.</b> We do not ask for identity numbers, health information or other special categories of information. Please do not put them in a support request.</li></ul>
<p>If you record information about other people in a tool, such as employees or customers, you are responsible for that information under the laws that apply to you. We do not process it for you and are not your processor or operator.</p>"""),
      ('share', 'Who receives it', f"""<ul>
<li><b>Paystack</b> processes payments and is responsible in its own right for the payment details you give it. Its privacy policy is on paystack.com.</li>
<li><b>Our web hosting and email provider</b> stores the order database and delivers email on our instructions.</li>
<li><b>Professional advisers and authorities</b>, such as accountants, auditors, tax authorities or courts, where the law requires it or to establish or defend a legal claim.</li>
<li><b>A successor</b>, if the store is sold or reorganised, on the same terms as this policy.</li></ul>
<p>We do not sell personal information and do not share it for cross-context behavioural advertising. We have not done either in the past twelve months.</p>"""),
      ('where', 'Where it is kept', """<p>The order database is hosted in South Africa. Paystack may process payment information in other countries under its own policy. If you are in the European Economic Area, the United Kingdom or Switzerland, this means your information is handled in countries that have not been recognised by the European Commission or the UK government as giving equivalent protection. It is protected by South Africa's Protection of Personal Information Act and by the measures below, and it is transferred because that is necessary to perform the contract you asked for.</p>"""),
      ('secure', 'How it is protected', """<ul>
<li>The site and the order service are served over encrypted connections.</li>
<li>Staff sign in with individual usernames and hashed passwords, with optional two-step codes, lockout after repeated failures and sessions that expire.</li>
<li>Every staff action on an order is written to an activity record.</li>
<li>Licence keys are signed, and support requests are reached only with the licence key or a private link.</li></ul>
<p>No system is perfectly secure. If a breach is likely to put you at risk, we will tell you and the relevant regulator as the law requires.</p>"""),
      ('rights', 'Your rights', f"""<p>Wherever you live, you may ask us to:</p>
<ul><li>confirm what information we hold about you and give you a copy;</li><li>correct information that is wrong;</li><li>delete your information;</li><li>stop or limit a use you object to;</li><li>give you your information in a portable form.</li></ul>
<p>Write to <a href="mailto:{m}">{m}</a> from the email address on your order, or quote your licence key, so we can be sure the request is yours. There is no charge. We answer within 30 days. A person you authorise may make the request for you if they show your written permission.</p>
<p>Two limits apply. We keep the payment record (reference, amount and date) for as long as tax law requires even after other details are erased. And once your details are erased we can no longer look up your licence, resend your key or answer support requests about it.</p>
<h3>European Economic Area, United Kingdom and Switzerland</h3>
<p>You have the rights of access, rectification, erasure, restriction, objection and data portability under the General Data Protection Regulation, and the right to complain to the data protection authority where you live or work.</p>
<h3>South Africa</h3>
<p>You have the rights given by the Protection of Personal Information Act, including the right to complain to the Information Regulator.</p>
<h3>United States, including California</h3>
<p>Residents of California and of other states with consumer privacy laws have the right to know, correct and delete their personal information, and the right not to be treated differently for using these rights. We honour these requests from any US resident, whether or not the law of your state applies to a business of our size. The categories of information we collect are identifiers (name, email address, IP address, licence key), commercial information (what you bought) and internet activity limited to server logs. We do not sell or share personal information, do not use sensitive personal information, and do not knowingly collect information from anyone under 16. Because nothing is sold or shared, there is nothing for a Global Privacy Control signal to switch off.</p>"""),
      ('auto', 'Automated decisions and marketing', """<p>No decision about you is made by automated means alone. We send email only about your order, your licence and your support requests. We do not send newsletters or promotional email.</p>"""),
      ('children', 'Children', """<p>The store is for businesses and adults. It is not directed at anyone under 18 and we do not knowingly collect information from children. If you believe a child has given us information, write to us and we will delete it.</p>"""),
      ('changes', 'Changes to this policy', """<p>If this policy changes, the new version is published here with a new date. If a change materially affects how information already collected is used, buyers are told by email before it takes effect.</p>"""),
     ])

def terms(S):
    n, o, m = S['name'], S['owner'], S['email']
    return dict(
     lead=f'These terms cover using this website and buying from it. The software itself is covered by the Licence terms, which form part of every purchase.',
     sections=[
      ('who', 'Who we are', f"""<p>{n} ({S['domain']}) is a store of {o}, a company registered in South Africa{(' (registration number ' + S['reg'] + ')') if S.get('reg') else ''}. In these terms "we" and "us" mean {o}. Contact: <a href="mailto:{m}">{m}</a>.{(' Address: ' + S['address'] + '.') if S.get('address') else ''}</p>
<p>By using the site or buying from it you agree to these terms, the <a href="licence.html">Licence terms</a>, the <a href="refunds.html">Refund policy</a>, the <a href="privacy.html">Privacy policy</a> and the <a href="cookies.html">Cookie policy</a>. If you buy for a company or other organisation, you confirm you are authorised to agree for it.</p>"""),
      ('buy', 'Buying', f"""<ul>
<li><b>What is sold.</b> Buying a product to own gives you a licence to use a Windows program, delivered as a download with a licence key. Renting gives you the web version of the product for one company, used in your browser, with no download and no Windows licence key. No physical goods are shipped.</li>
<li><b>Price.</b> Prices are shown in US dollars. The price to own is paid once. The price to rent is charged every month. The price shown at checkout is the full amount charged each time. Promotional prices apply while they are displayed.</li>
<li><b>VAT.</b> {o} is not registered for value-added tax. No VAT, GST or sales tax is charged or included in any price, and the purchase email is a receipt, not a tax invoice.</li>
<li><b>Currency.</b> Where the payment provider cannot charge in US dollars, your card is charged in the currency and amount shown at checkout before you pay. Your bank may add its own conversion or foreign transaction fees.</li>
<li><b>Payment.</b> Payment is taken by Paystack. A licence is issued only after Paystack confirms the payment.</li>
<li><b>Extra companies.</b> Each company on the web version is its own rental. The second company you rent with the same email address costs 80% of its normal rent, the third 75%, and each one after that 5% less, down to 50%. The percentage is set when the company is added and does not change if you cancel another company. Companies can be different kinds of business, and you can say that companies belong to one group so that group accounts are available for them.</li>
<li><b>Renting.</b> A rental is a subscription: Paystack charges your card or account the rental price each month, starting with your first payment, until you cancel. You can cancel at any time in the portal, and the cancellation takes effect at the end of the month you have already paid for. We do not refund part of a month. If a monthly payment fails, your company keeps working for 7 days and then opens view only, and you can still download it.</li>
<li><b>The contract.</b> Your order is an offer to buy. The contract is made when we send your licence key. If a payment is confirmed but no key arrives, write to us with the payment reference.</li>
<li><b>Delivery.</b> The download link and key are shown on screen straight after payment and emailed to the address you gave. Keep the email: it is your proof of purchase.</li>
<li><b>Before you buy.</b> Most tools have a live demo. Use it to check the tool does what you need.</li>
<li><b>Import and local taxes.</b> You are responsible for any tax your own country charges you for buying software from abroad.</li></ul>"""),
      ('licence', 'Your licence and your key', f"""<p>What you may do with the software is set out in the <a href="licence.html">Licence terms</a>. In summary: a licence in the name given at checkout, for that buyer's own organisation, with no source code. A purchase to own is for the Windows program, on up to the number of computers stated in your purchase email. A rental is for the web version only.</p>
<p>Your licence key opens the portal, the download and support for your order. Treat it like a password. Tell us promptly if you think someone else has it, so that we can issue a new one.</p>
<p>We may suspend or withdraw a licence that was obtained by fraud, paid for with a payment that is later reversed, or used in breach of the Licence terms.</p>"""),
      ('fixes', 'Fixes, updates and support', f"""<p>If a tool does not work as described on its product page, report it on the <a href="support.html">Support page</a>. We will correct faults in the version you bought within a reasonable time and make the corrected version available through your download link at no charge. Support is given by email in English.</p>
<p>We may release new versions with new features. Whether a new version is free to existing buyers is stated when it is released. If you own the licence, the version you bought keeps working either way, because it does not depend on our servers once activated. The web version is kept up to date by us. When a rental ends, your company opens view only: it can be viewed and downloaded, and nothing is deleted.</p>"""),
      ('data', 'Your data is your responsibility', """<p>The programs keep your records on your own computer or server. We hold no copy and cannot recover lost data. Keep regular backups, and keep them somewhere other than the computer the program runs on.</p>
<p>The tools let you set tax names, rates, account layouts and report formats. You are responsible for setting them correctly for your country and for the returns and financial statements you produce.</p>"""),
      ('guides', 'Applied IFRS & US GAAP and other free content', """<p>The guides, calculators and live demos are free and are provided for general information. They are drafts of how accounting standards apply to simplified examples at the date shown on each guide. They are not accounting, tax, audit or legal advice, they may contain errors, and standards change. Do not rely on them for a real transaction without the standards themselves and a qualified professional.</p>
<p>You may read, link to and quote short extracts from the guides with credit to the store. You may not republish them in bulk or sell them.</p>"""),
      ('use', 'Using the site', """<p>You agree not to: try to guess or use licence keys that are not yours; interfere with the site or the order service or probe them for weaknesses without our written permission; use automated tools to copy the site in bulk; or use the site to break any law.</p>"""),
      ('ip', 'Ownership', f"""<p>The software, the site, the guides and the {n} name and logo belong to {o} or its licensors. Buying a licence gives you a right to use the software, not ownership of it. Nothing on the site gives you a right to use our name or logo.</p>"""),
      ('warranty', 'What we promise, and what we do not', f"""<p>We promise that each product will work substantially as described on its product page when installed on a supported version of Windows, and that we have the right to license it to you.</p>
<p><b>Apart from that promise, and to the extent the law allows, the software, the site, the demos and the guides are provided as they are. We give no other warranty, express or implied, including any implied warranty of merchantability, fitness for a particular purpose or non-infringement, and we do not promise that the software will be free of errors or will meet requirements we were not told about.</b></p>
<p>Some laws do not allow these exclusions, in whole or in part. Where that is so, they apply only as far as your law permits. See "Rights that cannot be taken away" below.</p>"""),
      ('liability', 'Limit of liability', """<p><b>To the extent the law allows, our total liability to you for all claims connected with a product, the site or these terms is limited to the amount you paid us for the product concerned. We are not liable for loss of profit, revenue, business or data, for tax, penalties or interest arising from how a tool was set up or used, or for any indirect or consequential loss.</b></p>
<p>Nothing in these terms limits liability for death or personal injury caused by negligence, for fraud, for gross negligence or wilful misconduct, or for anything else that cannot lawfully be limited.</p>"""),
      ('consumer', 'Rights that cannot be taken away', """<p>If you buy as a consumer, the law of the country where you live may give you rights that no contract can remove. These terms do not remove them.</p>
<ul>
<li><b>European Economic Area and United Kingdom.</b> Digital content must be as described, fit for purpose and of satisfactory quality. If it is not, you are entitled to have it brought into conformity, and if that fails, to a price reduction or a refund. You also have a 14-day right to withdraw from a distance contract; how that applies to a download you asked to receive immediately is explained in the <a href="refunds.html">Refund policy</a>.</li>
<li><b>South Africa.</b> The Consumer Protection Act and the Electronic Communications and Transactions Act apply where their conditions are met.</li>
<li><b>United States.</b> Some states do not allow the exclusion of implied warranties or the limitation of incidental or consequential damages, so the limits above may not apply to you. You may have other rights that vary from state to state.</li></ul>"""),
      ('law', 'Governing law and disputes', f"""<p>These terms are governed by the law of South Africa, and the courts of South Africa have jurisdiction. If you are a consumer, you keep the protection of the mandatory laws of the country where you live, and you may bring a claim in the courts of that country.</p>
<p>Please write to <a href="mailto:{m}">{m}</a> first. Most problems are settled faster that way than through a bank dispute or a court.</p>"""),
      ('export', 'Trade restrictions', """<p>You may not buy or use the software if doing so would breach export control or sanctions laws that apply to you or to us.</p>"""),
      ('general', 'General', """<p>If part of these terms is found to be unenforceable, the rest still applies. If we do not enforce a term at once, we may still enforce it later. You may not transfer your rights under these terms without our agreement, except as the Licence terms allow. We may transfer ours to a successor to the store.</p>
<p>We may change these terms for future purchases by publishing a new version here with a new date. The terms that apply to a purchase are those in force on the day you bought; the version you accepted is recorded with your order.</p>"""),
     ])

def refunds(S):
    n, o, m = S['name'], S['owner'], S['email']
    return dict(
     lead='Software downloads cannot be handed back the way goods can, so refunds follow the rules below. They are written to be at least as generous as the law requires in the European Union, the United Kingdom, South Africa and the United States.',
     sections=[
      ('when', 'When you get your money back', f"""<ol class="ln">
<li><b>You changed your mind and have not activated the licence.</b> Ask within 14 days of buying. If the key has never been activated on any computer, the full price is refunded, whatever the reason. For a rental, the first month's payment is refunded if you ask within 14 days and have not yet created a company on the web version.</li>
<li><b>The software does not install, does not activate, or does not work as its product page describes.</b> Report it on the <a href="support.html">Support page</a> within 14 days of buying. We first try to fix it. If we cannot fix it within a reasonable time, the full price is refunded.</li>
<li><b>You were charged twice, or charged without receiving a key.</b> The extra or failed payment is refunded in full, at any time.</li>
<li><b>Your law gives you more.</b> If the consumer law of your country gives you a remedy for faulty digital content after 14 days, you have it. See "Faulty software after 14 days" below.</li></ol>"""),
      ('not', 'When a refund is not given', """<ul>
<li>A monthly rental payment for a month that has already started, after you have created a company on the web version. You can cancel so that no further payment is taken.</li>
<li>You changed your mind after activating the software on a computer. Most tools have a live demo so that this decision can be made before buying.</li>
<li>The software works as described but does not have a feature that was not on its product page.</li>
<li>Your computer does not run a supported version of Windows.</li>
<li>The licence was withdrawn for breach of the Licence terms.</li></ul>
<p>These limits do not affect the legal rights described on this page.</p>"""),
      ('eu', 'The 14-day right of withdrawal (European Economic Area and United Kingdom)', f"""<p>If you buy as a consumer in the EEA or the UK, you normally have 14 days to withdraw from a contract made online without giving a reason. For digital content that is not supplied on a physical medium, the law lets that right end once supply has begun, provided you asked for immediate supply and acknowledged that you would lose the right.</p>
<p>That is why the checkout asks you to tick a box before paying: you ask for the download and key at once, and acknowledge that the legal right to withdraw ends when supply begins. Your acknowledgement is recorded with your order and repeated in your purchase email.</p>
<p>In practice our own rule is wider than the legal one: under point 1 above you can still have a full refund within 14 days so long as the key has not been activated.</p>
<p>To withdraw, send any clear statement to <a href="mailto:{m}">{m}</a>. You may use this form, but do not have to:</p>
<blockquote class="form">To {o} ({n}), {m}:<br>I give notice that I withdraw from my contract for the following product: [product name]<br>Ordered on: [date]<br>Licence key or payment reference: [key or reference]<br>Name of consumer: [name]<br>Email address used for the order: [email]<br>Date: [date]</blockquote>"""),
      ('faulty', 'Faulty software after 14 days', f"""<p>In the EEA and the UK, digital content must match its description and be fit for its purpose. If a fault that existed when the software was supplied comes to light later, within the period your law sets, you are entitled to have it corrected free of charge. If it cannot be corrected within a reasonable time or without significant inconvenience to you, you are entitled to a price reduction or a refund. In South Africa the Consumer Protection Act may give similar remedies. Report the fault on the <a href="support.html">Support page</a> so that we can put it right.</p>"""),
      ('rent', 'Cancelling a rental', f"""<p>You can cancel a rental yourself at any time in the <a href="portal.html">portal</a>, or ask us to by writing to <a href="mailto:{m}">{m}</a>. No further payments are taken after you cancel. The rental keeps working to the end of the month you have paid for, plus 7 days, and then your company on the web version opens view only. It stays there, and you can still download it. If you were charged for a month after cancelling, or charged twice, that payment is refunded in full.</p>"""),
      ('how', 'How to ask', f"""<p>Write to <a href="mailto:{m}">{m}</a> from the email address on the order, or open a request on the <a href="support.html">Support page</a>, and give your licence key or Paystack payment reference. Say which of the cases above applies. We reply within three working days.</p>"""),
      ('paid', 'How the refund is paid', """<ul>
<li>Refunds are made through Paystack to the card or account that paid, within 14 days of our confirming the refund. Your bank may take further days to show it.</li>
<li>The amount refunded is the amount you were charged, in the currency you were charged in. We cannot refund your bank's own conversion or transaction fees, or exchange rate movements between the purchase and the refund.</li>
<li>When a refund is made, the licence is withdrawn. For a rental, the rental is also cancelled and the company becomes view only. For a purchase to own, the key can no longer be activated or downloaded, and you must stop using the software and uninstall it.</li>
<li>If you bought add-on modules for a system, a refund of the system also ends the add-ons; ask and we will refund add-ons bought within the same 14 days.</li></ul>"""),
      ('charge', 'Bank disputes', f"""<p>If something has gone wrong with a payment, please contact us before asking your bank to reverse it. When a payment is reversed the licence is withdrawn, and we can usually resolve the problem faster directly.</p>"""),
     ])

def cookies(S):
    n, m = S['name'], S['email']
    return dict(
     lead=f'{n} uses no advertising, analytics or tracking cookies. The only cookies and browser storage are the ones needed to do what you asked, so there is no cookie banner and nothing to accept or refuse. Visits are counted without cookies, as described below.',
     sections=[
      ('what', 'What cookies and browser storage are', """<p>A cookie is a small text file a website asks your browser to keep and send back. Browsers also offer storage that stays on your device and is not sent with each request. European rules treat both in the same way: anything not strictly necessary for a service you asked for needs your consent first. Nothing on this site falls into that category.</p>"""),
      ('ours', 'What this site sets', T(('Name', 'Set when', 'What it does', 'Lasts'), [
        ('<code>as_portal</code> (cookie)', 'You sign in to the portal with a licence key.', 'Keeps you signed in while you look at your products and requests. It holds a random session code, not your key or email address. It cannot be read by scripts and is sent only to this site.', 'Until you sign out or close the browser; 4 hours at most.'),
        ('<code>as_admin</code>, <code>as_flash</code> (cookies)', 'Store staff sign in.', 'The staff sign-in session, and a one-time confirmation message. Customers never receive these.', 'Session; the message lasts 30 seconds.'),
        ('<code>as_ignore</code> (local storage)', 'Store staff choose "Do not count this browser".', 'A marker that leaves that browser out of the visit statistics. Customers never receive it.', 'Until it is switched off on the same page.'),
        ('Live demo data (local storage and IndexedDB)', 'You open a live demo of a tool.', 'Holds the sample company and anything you type into the demo, entirely on your own device. It is never sent to us.', 'Until you clear your browser\'s site data.'),
       ]) + "<p>Each of these is strictly necessary for the feature it belongs to, and is set only when you use that feature. Browsing the shop, product pages and guides sets nothing at all.</p>"),
      ('third', 'Paystack, at checkout', """<p>When you press "Pay with Paystack", the payment form is loaded from Paystack's servers. Paystack may set its own cookies to take the payment securely and prevent fraud. Those cookies are Paystack's, are set only when you choose to pay, and are covered by Paystack's own policies on paystack.com.</p>"""),
      ('none', 'What this site does not use', """<ul><li>No analytics or statistics cookies. The site does count visits, but without any cookie or browser storage: see the privacy policy, section Visit statistics.</li><li>No advertising or retargeting cookies or pixels.</li><li>No social media buttons that track.</li><li>No fonts, scripts or images loaded from third parties on ordinary pages.</li></ul>
<p>If your browser sends a "Do Not Track" or Global Privacy Control signal, your visit is not counted at all.</p>"""),
      ('control', 'Your control', """<p>You can block or delete cookies and site data in your browser's settings. If you block them for this site, the portal sign-in and the "Build your own system" upgrade will not work, and live demos will not remember what you entered. Buying, downloading and reading the guides work without them, apart from Paystack's payment form.</p>"""),
      ('changes', 'Changes', f"""<p>If the site ever starts using a cookie or browser storage that is not strictly necessary, this page will be updated first and your consent will be asked before it is set. Questions: <a href="mailto:{m}">{m}</a>.</p>"""),
     ])

BUILD = {'privacy': privacy, 'terms': terms, 'refunds': refunds, 'cookies': cookies}
