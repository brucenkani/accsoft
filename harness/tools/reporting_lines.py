#!/usr/bin/env python3
"""Regroups the reporting-class picker by where each line lands in the statements and renames
"reporting class" to "reporting line" in the app and the user guide. Run from the source root.
Prints anything it expected and did not find, so wording that differs can be checked by hand."""
import re,sys,os
miss=[]
def rep(s,a,b,need=True):
    if a not in s:
        if need: miss.append(a[:60])
        return s
    return s.replace(a,b)
p='books/app.js'; s=open(p,encoding='utf-8').read()
a=s.index("function classOptions(sel){"); b=s.index("function head(eyebrow,title,sub,tools)")
s=s[:a]+'''function classOptions(sel){
/* grouped by where the line lands in the statements (its group), not just by statement: the lines look like accounts, the groups are the real reporting categories */
const order=IS_ROLES.concat(ASSET_ROLES,LIAB_ROLES,EQ_ROLES); const seen=new Set(order);
const grp=(label,L)=>L.length?`<optgroup label="${esc(label)}">${L.map(c=>`<option value="${esc(c.code)}">${esc(c.desc)} · ${esc(c.code)}</option>`).join('')}</optgroup>`:'';
const base=`<option value="">— not mapped —</option>`+order.map(r=>grp(ROLE_LABELS[r]||r,S.classes.filter(c=>c.role===r))).join('')+grp('Other',S.classes.filter(c=>!seen.has(c.role)));
return sel?base.replace(`value="${esc(sel)}"`,`value="${esc(sel)}" selected`):base;
}
'''+s[b:]
s=s.replace('eporting classes','eporting lines').replace('eporting class','eporting line')
for a,b in [
 ("Link each account to a reporting line. Each class carries","Link each account to a reporting line. Each line carries"),
 ("Every account maps to one reporting line. The class decides","Every account maps to one reporting line. The line decides"),
 ("'Reporting line','Class code','Balance'","'Reporting line','Line code','Balance'"),
 ("<th>Code</th><th>Description</th><th>Line type</th>","<th>Code</th><th>Description</th><th>Group</th>"),
 ('aria-label="Line type"','aria-label="Group"'),
 ("Unknown classes (add them in","Unknown lines (add them in"),
 ("Category applies to income statement classes.","Group is where the line lands in the statements. Category applies to income statement lines."),
 ("Accumulated depreciation and amortisation classes are paired with their cost class.","Accumulated depreciation and amortisation lines are paired with their cost line."),
 ("refers to a missing class.","refers to a missing reporting line."),
 ("'Mapping & classes'","'Mapping & reporting lines'"),
 ("without a valid class code get a suggested class","without a valid line code get a suggested reporting line"),
 ("with suggested classes to review","with suggested reporting lines to review"),
 ("'Description','Class'","'Description','Reporting line'"),
 ("The function of each class is set","The function of each reporting line is set"),
 ("'Class '+code+' already exists.'","'Reporting line '+code+' already exists.'"),
 ("toast('Class '+code+' added.')","toast('Reporting line '+code+' added.')"),
 ("is attributed to the class flagged","is attributed to the line flagged"),
 ("K(['Account','Class',","K(['Account','Reporting line',"),
 ("Accounts with a suggested class are marked","Accounts with a suggested line are marked"),
 ("Add a class for current borrowings","Add a reporting line for current borrowings"),
 ("Add the missing standard classes","Add the missing standard reporting lines"),
 ("existing accounts keep their classes. Map an account to a new class yourself","existing accounts keep their reporting lines. Map an account to a new line yourself"),
 ("Class code</label>","Line code</label>"),("'Suggested classes'","'Suggested lines'"),
 ("Add class","Add reporting line"),("Suggest classes for unmapped accounts","Suggest lines for unmapped accounts")]:
    s=rep(s,a,b)
open(p,'w',encoding='utf-8').write(s)
G=[("The function of each class is set","The function of each reporting line is set"),
("suggests a number and a class from the line's name; check the class, because it decides","suggests a number and a reporting line from the name in the file; check the reporting line, because it decides"),
("The class the account is mapped to","The reporting line the account is mapped to"),
("In the account form the classes are grouped under Income statement, Assets, Liabilities and Equity.","In the account form the reporting lines are grouped by where they land in the statements, for example Revenue, Operating expense, PPE – cost or Trade &amp; other payables."),
("only a naming habit; the class decides","only a naming habit; the reporting line decides"),
("suggests the class and the next free number; when the class has no account yet, the number follows on from the class above it","suggests the reporting line and the next free number; when the line has no account yet, the number follows on from the line above it"),
("For a company created before these classes existed","For a company created before these reporting lines existed"),
("Add the missing standard classes","Add the missing standard reporting lines"),
("listing the classes that suit","listing the lines that suit"),
("map an account to a new class yourself","map an account to a new line yourself"),
("lists every account with its class and where it lands","lists every account with its reporting line and where it lands"),
("Suggest classes for unmapped accounts","Suggest lines for unmapped accounts"),
("proposes a class from each account's name","proposes a reporting line from each account's name"),
("lets an accountant add a class (","lets an accountant add a reporting line ("),
("Add class","Add reporting line"),
("and set its line type, IFRS 18 category","and set its group, IFRS 18 category"),
("accounts without a valid class get a suggested class to review","accounts without a valid reporting line get a suggested one to review"),
("If you leave the class blank, one is suggested","If you leave the reporting line blank, one is suggested"),
("is unmapped or has a suggested class","is unmapped or has a suggested reporting line"),
("The class decides where the balance lands","The line decides where the balance lands"),
("the accounts that still need a class","the accounts that still need a reporting line"),
("and change the class where needed","and change the reporting line where needed"),
("What kind of line the class is, for example","Where the line lands in the statements, for example"),
("to create a class with a new code","to create a reporting line with a new code")]
for p in ['server/api/guide-page.txt','guide/guide-page.txt']:
    if not os.path.exists(p): continue
    s=open(p,encoding='utf-8').read()
    s=s.replace('eporting classes','eporting lines').replace('eporting class','eporting line').replace('Mapping &amp; classes','Mapping &amp; reporting lines').replace('Mapping & classes','Mapping & reporting lines')
    for a,b in G: s=rep(s,a,b,p.startswith('server'))
    s=re.sub(r'(<(?:dt|th|td|b)[^>]*>)Line type(</)',r'\1Group\2',s)
    open(p,'w',encoding='utf-8').write(s)
for p in ['site_static/guide/index.html','guide/index.html']:
    if os.path.exists(p):
        t=open(p,encoding='utf-8').read(); open(p,'w',encoding='utf-8').write(t.replace('eporting classes','eporting lines').replace('eporting class','eporting line'))
print('not found:',miss)
