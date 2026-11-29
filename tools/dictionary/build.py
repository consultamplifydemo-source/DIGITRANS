import json, re, sys
sys.path.insert(0, '.')
from spec_tables import T
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter

deck = json.load(open('deck.json'))
SYS, MODS, PROFILES = deck['SYS'], deck['MODULES'], deck['PROFILES']

# ---------- modules ----------
DEPT_OF_SYS = {"C1":"D2","C2":"D2","C3":"D3","C4":"D4","C5":"D2","C6":"D2","C7":"D6","C8":"D6","C9":"D3","C10":"D1","C11":"D6","C12":"D6",
               "X1":"D4","X2":"D2","X3":"D5","X4":"D3","X5":"D5","X6":"D3","X7":"D1","X8":"D6","X9":"D4","X10":"D2"}
MANDATORY = {"CORE","C1","C2","C12"}
DEPENDS = {"X10":["C3"],"C9":["C3"],"X4":["C3"],"X1":[],"C5":["C1"],"EXP":["X1"],"SER":["X1"],"BAT":["X1"],"JOB":["X1","C4"],
           "WMS":["X1"],"PRD":["X1"],"MRP":["PRD"],"QC":["X1"],"POS":["C3","C5"],"DMS":["C3"],"EXIM":["C3","C4"],"KOT":["X1","POS"],
           "PAT":["APT"],"SVC":["X3"],"FLD":["X3"],"TKT":["X3"],"PRJ":["X5"],"TMS":["X5"],"PRF":["C7"],"TRN":["C7"],"WFP":["C7"],"FBK":["C7"]}
modules = [("CORE","Platform core: company, people, parties, items, workflow, edit log","platform","",True,[])]
for k,v in SYS.items():
    modules.append((k,v,"system",DEPT_OF_SYS[k],k in MANDATORY,DEPENDS.get(k,[])))
for k,v in MODS.items():
    modules.append((k,v[0],"profile",v[1],False,DEPENDS.get(k,[])))
MODCODES = {m[0] for m in modules}

# ---------- profile defaults ----------
ALL_C = [f"C{i}" for i in range(1,13)]
prof_rows = []
for grp, plist in PROFILES:
    for code, name, pm in plist:
        base = ["CORE"] + ALL_C + ["X8","X10","X7"]
        if grp in ("Production","Trade","Retail"): base += ["X1","X9"]
        if grp == "Production": base += ["X2"]
        if grp == "Services": base += ["X5","X3"]
        if any(m in pm for m in ("RNT","SUB","SVC","WAR","CTR")): base += ["X6"]
        if any(m in pm for m in ("SVC","WAR","FLD","TKT")): base += ["X3"]
        if any(m in pm for m in ("PRJ","TMS")): base += ["X5"]
        if any(m in pm for m in ("PRD","BAT","EXP","SER","JOB","KOT","POS","ECM","WMS")): base += ["X1","X9"]
        mods = []
        for m in base + pm:
            if m not in mods: mods.append(m)
        prof_rows.append((grp, code, name, mods))

# ---------- dictionary rows ----------
STD = [("id","uuid",True,"","","","","","Text UUID from Utilities.getUuid(); column A"),
       ("company_id","uuid",True,"mdm.company","","","","","Standard"),
       ("branch_id","uuid",True,"mdm.branch","","","","","Standard"),
       ("version","integer",True,"","","","","computed","Incremented on every save"),
       ("created_by","uuid",True,"mdm.user","","","","computed",""),
       ("created_at","timestamptz",True,"","","","","computed",""),
       ("updated_by","uuid",True,"mdm.user","","","","computed",""),
       ("updated_at","timestamptz",True,"","","","","computed",""),
       ("deleted_at","timestamptz",False,"","","","","computed","Soft delete"),
       ("tx_id","text",True,"","","","","computed","Transaction that last wrote the row")]
modpat = re.compile(r'^(CORE|C\d{1,2}|X\d{1,2}|[A-Z]{2,4})$')

dd_tables, dd_cols, problems = [], [], []
allnames = {f"{x['schema']}.{x['table']}" for x in T}
for tb in T:
    full = f"{tb['schema']}.{tb['table']}"
    explicit = []
    for line in tb['cols']:
        f = (line.split('|') + ['']*9)[:max(9, len(line.split('|')))]
        name, typ, req, ref, choices = f[0], f[1], f[2]=='Y', f[3], f[4]
        module, owner, sens, computed, notes = '', '', '', False, []
        for tok in f[5:]:
            tok = tok.strip()
            if not tok: continue
            if tok in ('encrypt','mask'): sens = tok
            elif tok.startswith('computed'):
                computed = True
                rest = tok[len('computed'):].lstrip('; ').strip()
                if rest: notes.append(rest)
            elif tok.startswith('@'):
                p = tok.split(';',1); ref = p[0].strip()
                if len(p) > 1 and p[1].strip(): notes.append(p[1].strip())
            elif re.match(r'^D\d', tok): owner = tok
            elif modpat.match(tok) and tok in MODCODES: module = tok
            else:
                if tok.startswith('@'): ref = tok
                else: notes.append(tok)
        # notes may carry @partner
        for n in list(notes):
            if n.startswith('@'):
                ref = n.split(';')[0].strip(); notes.remove(n)
                rest = n.split(';',1)[1].strip() if ';' in n else ''
                if rest: notes.append(rest)
        explicit.append(dict(name=name, type=typ, req=req, ref=ref, choices=choices, module=module or tb['module'],
                             owner=owner, sens=sens, computed=computed, note='; '.join(notes)))
    names = {c['name'] for c in explicit}
    cols = []
    for (n,ty,rq,rf,ch,mo,ow,cp,nt) in STD:
        if n in names and n != 'id': continue
        if n == 'company_id' and not tb['comp']: continue
        if n == 'branch_id' and not tb['br']: continue
        cols.append(dict(name=n,type=ty,req=rq,ref=rf,choices='',module='CORE',owner='',sens='',computed=(cp=='computed'),note=nt,std=True))
        if n == 'branch_id' or (n=='company_id' and not tb['br']) or (n=='id' and not tb['comp']):
            pass
    # put explicit columns after id/company/branch, before version
    head = [c for c in cols if c['name'] in ('id','company_id','branch_id')]
    tail = [c for c in cols if c['name'] not in ('id','company_id','branch_id')]
    ordered = head + [dict(c, std=False) for c in explicit] + tail
    for i, c in enumerate(ordered, 1):
        if c['ref'] and not c['ref'].startswith('@'):
            tgt = c['ref']
            if tgt not in allnames:
                c['later'] = True
        dd_cols.append(dict(schema=tb['schema'], table=tb['table'], pos=i, **c))
    if tb['numbering'] and tb['numbering'] not in names:
        problems.append(f"{full}: numbering column {tb['numbering']} missing")
    for u in [x for x in tb['unique'].split(',') if x]:
        if u not in {c['name'] for c in ordered}:
            problems.append(f"{full}: unique column {u} missing")
    dd_tables.append(dict(tb, ncols=len(ordered)))

# validation
for c in dd_cols:
    if c['module'] not in MODCODES: problems.append(f"{c['schema']}.{c['table']}.{c['name']}: unknown module {c['module']}")
    if c['ref'].startswith('@'):
        partner = c['ref'][1:]
        if not any(d['schema']==c['schema'] and d['table']==c['table'] and d['name']==partner for d in dd_cols):
            problems.append(f"{c['schema']}.{c['table']}.{c['name']}: partner {partner} missing")
    if c['name'].endswith('_id') and not c['ref'] and c['name'] not in ('id','tx_id','record_id','source_id','recipient_id','upi_id','spreadsheet_id'):
        problems.append(f"{c['schema']}.{c['table']}.{c['name']}: _id column without a reference")
later = sorted({c['ref'] for c in dd_cols if c.get('later')})
print("tables", len(dd_tables), "columns", len(dd_cols))
print("refs to later-phase tables:", later)
print("problems:", *problems, sep="\n  ")
json.dump(dict(tables=[{k:v for k,v in t.items() if k!='cols'} for t in dd_tables], cols=dd_cols, modules=modules, profiles=prof_rows, later=later), open('dd.json','w'), ensure_ascii=False)
