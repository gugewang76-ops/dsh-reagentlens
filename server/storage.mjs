import { normalizeProfile,cardLimit,withinPayload,profileKey,abTerm } from '../src/antibodies.js'
import {priceRows} from '../src/ab-evidence.js'
import {humanIdentity} from '../src/ab-names.js'
import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { batchData, fold, groupId, offerId, publicTerm, splitTerm, safeRow, safeLead, validDate, rowsLimit, linksLimit } from '../src/warehouse-data.js'

const hash=s=>createHash('sha256').update(s).digest('hex')
const idOK=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s)
const unique=rows=>[...new Set(rows.filter(Boolean))]
const list=(a,n,verify)=>Array.isArray(a)?a.slice(0,n).map(verify).filter(Boolean):[]
const parse=s=>{try{return JSON.parse(s)}catch{return null}}

// This process is reachable only through the account's SSH session.
// No socket, no SQL/URL/path arguments, no native extensions, no page bodies.
export function openWarehouse(path){
  const db=new DatabaseSync(path,{allowExtension:false})
  db.exec('PRAGMA busy_timeout=4000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA trusted_schema=OFF;')
  db.exec('CREATE TABLE IF NOT EXISTS schema_meta(version INTEGER PRIMARY KEY CHECK(version=1)); INSERT OR IGNORE INTO schema_meta VALUES(1);')
  if(db.prepare('SELECT version FROM schema_meta').get().version!==1)throw Error('upgrade required')
  db.exec([
    'CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY, query TEXT NOT NULL, qkey TEXT NOT NULL, mode TEXT NOT NULL, stamp TEXT NOT NULL, saved_at TEXT NOT NULL, status TEXT NOT NULL, row_count INTEGER NOT NULL, priced INTEGER NOT NULL, links TEXT NOT NULL, failed INTEGER NOT NULL)',
    'CREATE INDEX IF NOT EXISTS runs_by_keyword ON runs(qkey,stamp DESC)',
    'CREATE INDEX IF NOT EXISTS runs_by_time ON runs(stamp DESC)',
    'CREATE TABLE IF NOT EXISTS discoveries(qkey TEXT PRIMARY KEY, direct TEXT NOT NULL, expanded TEXT NOT NULL) WITHOUT ROWID',
    'CREATE TABLE IF NOT EXISTS antibody_cards(run_id TEXT NOT NULL REFERENCES runs(id), aid TEXT NOT NULL, checked_at TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY(run_id,aid)) WITHOUT ROWID',
    'CREATE INDEX IF NOT EXISTS cards_by_date ON antibody_cards(aid,checked_at DESC)',
    'CREATE TABLE IF NOT EXISTS antibody_alias(term TEXT NOT NULL, aid TEXT NOT NULL, PRIMARY KEY(term,aid)) WITHOUT ROWID',
    'CREATE TABLE IF NOT EXISTS products(pid TEXT PRIMARY KEY, brand TEXT NOT NULL, sku TEXT NOT NULL, size TEXT NOT NULL, name TEXT NOT NULL, updated TEXT NOT NULL)',
    'CREATE TABLE IF NOT EXISTS aliases(term TEXT NOT NULL, pid TEXT NOT NULL REFERENCES products(pid), PRIMARY KEY(term,pid)) WITHOUT ROWID',
    'CREATE TABLE IF NOT EXISTS sources(sid TEXT PRIMARY KEY, pid TEXT NOT NULL REFERENCES products(pid), company TEXT NOT NULL, url TEXT NOT NULL, touched TEXT NOT NULL)',
    'CREATE INDEX IF NOT EXISTS sources_by_product ON sources(pid,touched DESC)',
    'CREATE TABLE IF NOT EXISTS observations(run_id TEXT NOT NULL REFERENCES runs(id), sid TEXT NOT NULL REFERENCES sources(sid), observed_at TEXT NOT NULL, state TEXT NOT NULL, cny_fen INTEGER, stock TEXT, lead TEXT, data TEXT NOT NULL, PRIMARY KEY(run_id,sid)) WITHOUT ROWID',
    'CREATE INDEX IF NOT EXISTS offers_by_source ON observations(sid,observed_at DESC)',
    "CREATE INDEX IF NOT EXISTS priced_by_source ON observations(sid,observed_at DESC) WHERE cny_fen IS NOT NULL AND state='verified'"
  ].join(';\n'))
  const stmt=s=>db.prepare(s)
  const one=stmt('SELECT id,stamp,query,status,mode,row_count AS count,priced FROM runs WHERE id=?')
  const saveRun=stmt('INSERT INTO runs VALUES(?,?,?,?,?,?,?,?,?,?,?)')
  const product=stmt('INSERT INTO products VALUES(?,?,?,?,?,?) ON CONFLICT(pid) DO UPDATE SET name=excluded.name,updated=excluded.updated WHERE excluded.updated>products.updated')
  const alias=stmt('INSERT OR IGNORE INTO aliases VALUES(?,?)')
  const source=stmt('INSERT INTO sources VALUES(?,?,?,?,?) ON CONFLICT(sid) DO UPDATE SET touched=MAX(sources.touched,excluded.touched)')
  const observation=stmt('INSERT INTO observations VALUES(?,?,?,?,?,?,?,?)')
  const latest=stmt("SELECT stamp,links,status,mode FROM runs WHERE qkey=? AND mode IN ('catalog','open') ORDER BY stamp DESC,rowid DESC LIMIT 1")
  const refreshed=stmt('SELECT direct,expanded FROM discoveries WHERE qkey=?')
  const discovery=stmt('INSERT INTO discoveries VALUES(?,?,?) ON CONFLICT(qkey) DO UPDATE SET direct=MAX(discoveries.direct,excluded.direct),expanded=MAX(discoveries.expanded,excluded.expanded)')
  const runs=stmt("SELECT query,stamp,mode,status,row_count AS count,priced FROM runs WHERE rowid IN (SELECT (SELECT x.rowid FROM runs x WHERE x.qkey=r.qkey AND (x.mode='antibody')=r.ab AND x.mode!='report' ORDER BY stamp DESC,rowid DESC LIMIT 1) FROM (SELECT qkey,(mode='antibody') AS ab FROM runs WHERE mode!='report' ORDER BY stamp DESC,rowid DESC LIMIT 160) r) ORDER BY stamp DESC,rowid DESC LIMIT 8")
  const byQuery=stmt("SELECT o.sid,MAX(o.observed_at) AS touched FROM observations o JOIN runs r ON o.run_id=r.id WHERE r.qkey=? AND r.mode!='report' AND r.stamp>datetime('now','-120 days') GROUP BY o.sid ORDER BY touched DESC LIMIT 48")
  const byAlias=stmt('SELECT s.sid FROM aliases a JOIN sources s ON s.pid=a.pid WHERE a.term=? ORDER BY s.touched DESC LIMIT 32')
  const lastOffer=stmt("SELECT data,state FROM observations WHERE sid=? AND state!='reported' ORDER BY observed_at DESC LIMIT 1")
  const lastGood=stmt("SELECT data FROM observations WHERE sid=? AND state='verified' ORDER BY observed_at DESC LIMIT 1")
  const prices=stmt("SELECT observed_at AS date,cny_fen FROM observations WHERE sid=? AND cny_fen IS NOT NULL AND state='verified' GROUP BY observed_at,cny_fen ORDER BY observed_at DESC LIMIT 6")
  const addCard=stmt('INSERT INTO antibody_cards VALUES(?,?,?,?)')
  const addAlias=stmt('INSERT OR IGNORE INTO antibody_alias VALUES(?,?)')
  const cardKeys=stmt('SELECT aid FROM antibody_alias WHERE term=? LIMIT 48')
  const recentCards=stmt("SELECT id,stamp FROM runs WHERE qkey=? AND mode='antibody' AND row_count>0 ORDER BY stamp DESC,rowid DESC LIMIT 1")
  const batchCards=stmt('SELECT aid FROM antibody_cards WHERE run_id=?')
  const lastCard=stmt('SELECT c.data FROM antibody_cards c JOIN runs r ON r.id=c.run_id WHERE c.aid=? ORDER BY c.checked_at DESC,r.stamp DESC LIMIT 1')
  const counts=stmt('SELECT (SELECT count(DISTINCT aid) FROM antibody_cards) AS antibodies,(SELECT count(*) FROM runs) AS runs,(SELECT count(*) FROM products) AS products,(SELECT count(*) FROM observations) AS observations')
  function save(input){
    if(!idOK(input?.id)||!validDate(input.stamp)||Date.parse(input.stamp)>Date.now()+86400000)throw Error('bad receipt')
    const {id,stamp}=input
    const {query,rows,links,mode,status,failed,discovery:discovered,searched}=batchData(input)
    if(!Array.isArray(input.rows)||!Array.isArray(input.links)||rows.length!==input.rows.length||links.length!==input.links.length||rows.some(r=>Date.parse(r.date)>Date.now()+86400000))throw Error('invalid entries')
    if(rows.some(r=>(r.state==='reported')!==(mode==='report')))throw Error('wrong source type')
    const cards=mode==='antibody'?list(input.cards,cardLimit,normalizeProfile):[]
    if(mode==='antibody'&&(rows.length||cards.length!==input.cards?.length)||mode!=='antibody'&&input.cards?.length)throw Error('bad profiles')
    // Antibody cards and their evidence are a single receipt. Derive all
    // commercial observations from their checked identities here. Do not
    // use earlier prices on a failed refresh to create a new observation.
    const observations=mode==='antibody'?cards.flatMap(priceRows).map(safeRow).filter(Boolean):rows
    if(observations.some(r=>Date.parse(r.date)>Date.now()+86400000))throw Error('invalid observation date')
    const uniqueRows=[...new Map(observations.map(r=>[offerId(r),r])).values()]
    db.exec('BEGIN IMMEDIATE')
    try{
      if(!one.get(id)){
        const priced=uniqueRows.filter(r=>r.state==='verified'&&r.price!=null).length
        saveRun.run(id,query,fold(query),mode,stamp,new Date().toISOString(),status,mode==='antibody'?cards.length:uniqueRows.length,priced,JSON.stringify(links),Number(failed))
        if(discovered||searched)discovery.run(fold(query),discovered?stamp:'',searched?stamp:'')
        for(const c of cards){
          if(Date.parse(c.date)>Date.now()+86400000||c.store&&[c.store.checked,c.store.attempted].some(t=>Date.parse(t)>Date.now()+86400000))throw Error('invalid date')
          const aid=hash(profileKey(c))
          addCard.run(id,aid,c.date,JSON.stringify(c))
          for(const key of unique([c.sku,c.brand+' '+c.sku,c.id,c.rrid,c.gene,c.clone]))addAlias.run(fold(key),aid)
        }
        for(const r of uniqueRows){
          const pid=hash(groupId(r)),sid=hash(offerId(r))
          product.run(pid,r.brand,r.sku,r.size,r.name,r.date)
          if(mode!=='report'){
            const names=unique([r.sku,r.name,...r.name.split(/[/／]/).map(s=>s.trim()).filter(s=>s.length>=2&&s.length<=64)])
            for(const t of unique(names.flatMap(n=>[fold(n),fold(r.brand+' '+n)])))alias.run(t,pid)
          }
          source.run(sid,pid,r.company,r.url,r.date)
          observation.run(id,sid,r.date,r.state,r.price!=null?Math.round(r.price*100):null,r.stock??null,r.lead??null,JSON.stringify(r))
        }
      }
      const receipt=one.get(id)
      if(receipt.query!==query||receipt.stamp!==stamp)throw Error('receipt mismatch')
      db.exec('COMMIT')
      return receipt
    }catch(e){db.exec('ROLLBACK');throw e}
  }
  function lookup(q){
    const query=publicTerm(q),k=fold(query),meta=latest.get(k)
    const keys=unique([k,fold(splitTerm(query).query)])
    const ids=unique([...byQuery.all(k),...keys.flatMap(t=>byAlias.all(t))].map(r=>r.sid))
    const rows=[]
    for(const id of ids){
      const last=lastOffer.get(id)
      if(!last)continue
      const row=safeRow(parse(lastGood.get(id)?.data||last.data))
      if(!row)continue
      const history=prices.all(id).map(p=>({date:p.date,price:p.cny_fen/100}))
      rows.push({...row,history,lastState:last.state})
      if(rows.length===rowsLimit)break
    }
    return {query,...refreshed.get(k),stamp:meta?.stamp,status:meta?.status,rows,links:list(parse(meta?.links),linksLimit,safeLead)}
  }
  function dispatch(action,payload={}){
    if(action==='health')return {ok:stmt('SELECT 1 AS present FROM sqlite_master WHERE name=?').get('runs')?.present===1}
    if(action==='save')return save(payload)
    if(action==='profiles'){
      const query=publicTerm(payload.query)
      const match=recentCards.get(fold(query))
      const term=abTerm(query)
      const symbol=humanIdentity(term)?.gene
      const keys=unique([fold(query),fold(term),...(symbol?[fold(symbol)]:[])])
      const ids=unique([...(match?batchCards.all(match.id):[]),...keys.flatMap(t=>cardKeys.all(t))].map(r=>r.aid))
      return {query,stamp:match?.stamp,cards:withinPayload(ids.slice(0,cardLimit).map(aid=>normalizeProfile(parse(lastCard.get(aid)?.data))).filter(Boolean))}
    }
    if(action==='lookup')return lookup(payload.query)
    if(action==='recent')return {recent:runs.all(),totals:counts.get()}
    throw Error('unknown operation')
  }
  return {dispatch,close:()=>db.close()}
}
