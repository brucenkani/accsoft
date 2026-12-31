"""The public page that explains Connected apps (developers.html): generated from the same facts as api/connect.php (31 Dec 2026).
Every address and field named here is checked by store/test/connect_web_test.py."""
import html
e = html.escape
B = 'https://accsoft.store/api/v1.php'
TITLE = 'Connect Accounting Software to n8n, Zapier and Your Own Programs'
DESC = 'Connect the web version of Accounting Software to n8n, Zapier, Make, an online shop or your own program: read customers and invoices, send orders in as draft invoices, and be told when an invoice is posted or paid.'
CSS = '''<style>.dv{background:#0f2a22;color:#e8f2ee;border-radius:10px;padding:14px 16px;overflow:auto;font:13px/1.55 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;margin:10px 0 18px}.dv code{white-space:pre;background:none;color:inherit;padding:0}.dvt{overflow:auto;margin:10px 0 18px}.dvt table{border-collapse:collapse;width:100%;font-size:.93rem}.dvt th,.dvt td{border:1px solid var(--line,#dfe6e2);padding:7px 10px;text-align:left;vertical-align:top}.dvt th{background:var(--soft,#f3f6f4)}article.post{max-width:820px;margin:auto}article.post h2{margin-top:34px}</style>'''
def code(t): return '<pre class="dv"><code>'+e(t.strip('\n'))+'</code></pre>'
def table(head,rows): return '<div class="dvt"><table><thead><tr>'+''.join(f'<th>{h}</th>' for h in head)+'</tr></thead><tbody>'+''.join('<tr>'+''.join(f'<td>{c}</td>' for c in r)+'</tr>' for r in rows)+'</tbody></table></div>'
T1=table(['Address','What it returns','Filters'],[
 ['<code>GET /company</code>','Name, currency, year end, whether it is registered for sales tax',''],
 ['<code>GET /customers</code>','Id, code, name, email, phone, tax number, address, payment terms, balance','<code>search</code>'],
 ['<code>GET /suppliers</code>','The same for suppliers','<code>search</code>'],
 ['<code>GET /items</code>','Id, code, name, selling price, unit',''],
 ['<code>GET /invoices</code>','The newest 1,000 posted invoices: number, dates, customer, net, sales tax, total, outstanding, status','<code>status</code> (open, overdue, paid), <code>customer</code>, <code>from</code>, <code>to</code>'],
 ['<code>GET /bills</code>','The same for supplier invoices','<code>status</code>, <code>supplier</code>, <code>from</code>, <code>to</code>'],
 ['<code>GET /leads</code>','CRM leads, newest first: name, business, email, phone, source, status, possible value, owner','<code>status</code> (new, working, converted, lost)'],
 ['<code>GET /deals</code>','CRM deals: title, customer, status, stage and its chance of winning, value, expected closing date, owner','<code>status</code> (open, won, lost)'],
 ['<code>GET /inbox/{id}</code>','What happened to something handed in','']])
T2=table(['Event','When'],[['<code>invoice.posted</code>','A sales invoice is posted'],['<code>invoice.paid</code>','An invoice is paid in full'],['<code>credit_note.posted</code>','A credit note is posted'],['<code>bill.posted</code>','A supplier invoice is posted'],['<code>bill.paid</code>','A supplier invoice is paid in full'],['<code>receipt.posted</code>','A customer receipt is posted'],['<code>supplier_payment.posted</code>','A supplier payment is posted'],['<code>customer.created</code> / <code>supplier.created</code>','A customer or supplier is added'],['<code>lead.created</code>','A lead is added to the CRM'],['<code>deal.won</code> / <code>deal.lost</code>','A CRM deal is marked won or lost']])
T3=table(['Answer','Meaning'],[['<code>200</code>, <code>202</code>','Done, or accepted and waiting to be taken in'],['<code>400</code>','Something in the request is missing or not valid; the <code>error</code> text says what'],['<code>401</code>','No key, or a key that was removed'],['<code>402</code>','The rental has ended'],['<code>404</code>','Nothing at that address'],['<code>409</code>','The company has not been opened in Accounting Software since the key was created, so its lists are not prepared yet'],['<code>429</code>','Too many requests: 120 a minute for each key']])
body=f'''<div class="hero"><div class="wrap"><div class="crumbs"><a href="index.html">Accounting Software</a> / Connect other programs</div><h1>Connect Accounting Software to n8n, Zapier and your own programs</h1><p>Read customers and invoices, send orders in as draft invoices, and be told the moment an invoice is posted or paid. Included with every web rental.</p><ul class="trust"><li>Works with n8n, Zapier and Make</li><li>A key for each program</li><li>Drafts only: nothing posted is ever changed</li></ul></div></div>
<div class="wrap narrow"><article class="post">
<h2>What a connected program can do</h2>
<ul><li><b>Read</b> the company, its customers, suppliers, items, invoices and supplier invoices, with totals and what is still owing.</li>
<li><b>Hand in</b> a customer, a supplier, a sales invoice or a supplier invoice. An invoice arrives in Accounting Software as a <b>draft</b> with the next number, for a person to check and post.</li>
<li><b>Be told</b> when an invoice is posted or paid, a receipt or payment is posted, or a customer or supplier is added.</li></ul>
<p>A connected program can never post a document, and can never change or delete anything that exists. Posted documents stay exactly as they were posted.</p>

<h2>Step 1: create a key</h2>
<ol><li>Open the company in Accounting Software on the web, signed in as its owner or an administrator.</li><li>Go to <b>Accounting › Connected apps</b> and click <b>New key</b>.</li><li>Name the program that will use it and click <b>Create key</b>.</li><li>Copy the key straight away. It is shown once.</li></ol>
<p>Every request carries the key in a header named <code>X-API-Key</code>. A key works for one company. Remove it on the same page and it stops working at once.</p>
{code(f"""curl {B}/company \\
  -H "X-API-Key: as_your_key_here" """)}

<h2>Step 2: read</h2>
<p>All addresses start with <code>{B}</code>. Lists come in pages: add <code>?limit=100&amp;offset=0</code> (up to 500 at a time).</p>
{T1}
<p>Balances and invoice totals are the figures from the last time the company was saved in Accounting Software; each answer says when that was in <code>figuresAsAt</code>.</p>

<h2>Step 3: send an order in as a draft invoice</h2>
{code(f"""curl -X POST {B}/invoices \\
  -H "X-API-Key: as_your_key_here" -H "Content-Type: application/json" \\
  -d '{{
    "reference": "SHOP-1042",
    "date": "2027-01-15",
    "customer": {{ "name": "Example Hardware Limited", "email": "accounts@example.com", "tax_number": "12345678" }},
    "notes": "Paid online",
    "lines": [
      {{ "itemCode": "OJ1", "quantity": 12, "unitPrice": 28 }},
      {{ "description": "Delivery", "unitPrice": 50, "vat": false }}
    ]
  }}'""")}
<ul><li><code>reference</code> is required: the order number in the other program. The same reference is never taken in twice, so a flow can safely be run again.</li>
<li>The customer is matched by id, tax number, or name. A customer who is not there yet is added.</li>
<li>A line needs a <code>description</code> or an <code>itemCode</code>, and a <code>unitPrice</code>. An item code brings the item's own account and sales tax treatment. <code>"vat": false</code> marks a line that carries no sales tax. In a company not registered for sales tax, no line carries sales tax.</li>
<li>Optional: <code>dueDate</code>, <code>pricesIncludeVat</code>, <code>discountPercent</code> on a line.</li></ul>
<p>The answer is <code>202</code> with an <code>id</code>. The draft appears in Accounting Software the next time someone has the company open (within about two minutes when it is open). Ask <code>GET /inbox/{{id}}</code> to see the draft number, or the reason it was not taken in, such as a date in a locked period.</p>
<p>Supplier invoices work the same way at <code>POST /bills</code>, with <code>supplier</code> in place of <code>customer</code>, an optional <code>supplierInvoiceNumber</code>, and an optional <code>account</code> code on each line. A line with no account, or one that does not exist, goes to the Suspense account for a person to correct. <code>POST /customers</code> and <code>POST /suppliers</code> add a customer or supplier on their own.</p>
<p>A lead from a website form, a Facebook lead form or a chat goes to <code>POST /leads</code> with <code>name</code> or <code>company</code> (one of the two is needed) and, optionally, <code>email</code>, <code>phone</code>, <code>source</code>, <code>notes</code>, <code>value</code> and <code>reference</code>. It arrives in the CRM as a new lead with nobody assigned, and gets a first-contact follow-up. Customers and suppliers are handed in the same way at <code>POST /customers</code> and <code>POST /suppliers</code>.</p>

<h2>Step 4: be told when something happens</h2>
<ol><li>On <b>Connected apps</b>, click <b>New address</b>.</li><li>Paste the address of the other program (in n8n, the Production URL of a Webhook node). It must start with https://.</li><li>Tick what it should be told about and click <b>Add address</b>. Click <b>Send a test</b> to check it.</li></ol>
{T2}
{code("""{
  "id": "5f1c…",
  "type": "invoice.posted",
  "created": "2027-01-15T09:12:44+00:00",
  "company": { "id": "…", "name": "Example Trading Limited" },
  "data": {
    "id": "inv…", "number": "INV0226", "date": "2027-01-15", "dueDate": "2027-02-14",
    "customer": { "id": "C12", "name": "Example Hardware Limited", "email": "accounts@example.com" },
    "lines": [ { "description": "Orange juice 1L", "quantity": 12, "unitPrice": 28 } ],
    "net": 336, "vat": 53.76, "total": 389.76, "outstanding": 389.76
  }
}""")}
<p>Each thing is told once. A message that is not accepted (an answer other than 2xx) is tried again up to five times. Messages usually arrive within a minute of the save.</p>
<h3>Checking a message really came from Accounting Software (optional)</h3>
<p>Each message carries a header <code>X-AccSoft-Signature: sha256=…</code>. It is the HMAC-SHA256 of the exact body, using the signing secret shown when the address was added. Work it out the same way and compare.</p>

<h2>n8n, step by step</h2>
<h3>Reading from Accounting Software or handing something in</h3>
<ol><li>Add an <b>HTTP Request</b> node.</li><li>Method: <b>GET</b> to read, <b>POST</b> to hand in. URL: for example <code>{B}/invoices?status=overdue</code>.</li><li>Authentication: <b>Generic Credential Type</b>, then <b>Header Auth</b>. Create a credential with Name <code>X-API-Key</code> and the key as the Value.</li><li>For POST: switch on <b>Send Body</b>, choose <b>JSON</b>, and build the body as in step 3 above.</li></ol>
<h3>Starting a flow when an invoice is posted or paid</h3>
<ol><li>Add a <b>Webhook</b> node as the first node. HTTP Method: <b>POST</b>.</li><li>Copy its <b>Production URL</b> into Accounting Software under <b>Connected apps › New address</b>, and tick the events.</li><li>Activate the workflow, then click <b>Send a test</b> in Accounting Software.</li><li>The invoice is in <code>body.data</code>: for example <code>body.data.customer.email</code> and <code>body.data.total</code>.</li></ol>
<p>Zapier ("Webhooks by Zapier") and Make ("HTTP" and "Webhooks" modules) work the same way.</p>

<h2>Ideas to start with</h2>
<ul><li>An online shop order becomes a draft invoice in Accounting Software.</li><li>When an invoice is posted, a WhatsApp or SMS goes to the customer through a messaging service.</li><li>When an invoice is paid, a row is added to a Google Sheet and the sales team is told.</li><li>Every Monday, the overdue invoices are sent to the owner's phone.</li><li>A form on a website adds a new customer.</li></ul>
<p>For reminders, statements, payslips and a daily summary by email, no other program is needed: switch them on under <b>Accounting › Automations</b>.</p>

<h2>Limits and answers</h2>
{T3}
<p>Connected apps work with a company kept online. Connected apps work in the web version, where the company is kept online. A company kept only on a computer with the Windows program is not reachable from the internet.</p>
<p style="margin-top:26px"><a class="btn" href="web.html">See the web version</a> <a class="btn ghost" href="learn.html">Learn</a></p>
</article></div>
'''

import re as _re
body = _re.sub(r'<div class="hero"><div class="wrap"><div class="crumbs">.*?</div><h1>(.*?)</h1><p>(.*?)</p><ul class="trust">.*?</ul></div></div>\n<div class="wrap narrow"><article class="post">',
               lambda m: '<section class="blk"><div class="wrap"><article class="post"><p class="fine"><a href="index.html">Accounting Software</a> / Connect other programs</p><h1 style="font-size:clamp(2rem,4vw,3rem)">' + m.group(1) + '</h1><p style="max-width:62ch">' + m.group(2) + '</p>', body, flags=_re.S)
body = body.replace('</article></div>', '</article></div></section>')
BODY = CSS + body
