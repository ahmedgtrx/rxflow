// Offline final refresh planner. This module NEVER accesses network/files and
// has no CLI that can print private SQL. Call with decrypted source snapshots
// in memory; the caller protects the returned SQL bytes before persistence.
import { convertSnapshot, specs } from '../import-snapshot.mjs';
import { createHash } from 'node:crypto';

function canonical(v) {
  if(v===null||typeof v!=='object')return JSON.stringify(v);
  if(Array.isArray(v))return `[${v.map(canonical).join(',')}]`;
  return `{${Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')}}`;
}
function diffRows(oldRows,newRows,keys) {
  if(!keys.length) {
    const counts=rows=>{const m=new Map();for(const row of rows){const k=canonical(row);m.set(k,(m.get(k)??0)+1);}return m;};
    const a=counts(oldRows),b=counts(newRows);let inserted=0,deleted=0;
    for(const k of new Set([...a.keys(),...b.keys()])) {const d=(b.get(k)??0)-(a.get(k)??0);if(d>0)inserted+=d;else deleted-=d;}
    return {inserted,deleted,changed:0};
  }
  const map=rows=>new Map(rows.map(row=>[canonical(keys.map(k=>row[k])),canonical(row)]));
  const a=map(oldRows),b=map(newRows);let inserted=0,deleted=0,changed=0;
  for(const [k,v] of a){if(!b.has(k))deleted++;else if(b.get(k)!==v)changed++;}
  for(const k of b.keys())if(!a.has(k))inserted++;
  return {inserted,deleted,changed};
}
function sqlValue(v){
  if(v===null)return 'NULL';
  if(typeof v==='number'&&Number.isSafeInteger(v))return String(v);
  if(typeof v==='string')return `CAST(X'${Buffer.from(v,'utf8').toString('hex')}' AS TEXT)`;
  throw new Error('Unexpected target SQLite cell type');
}
function rowHash(db,name){return createHash('sha256').update(db.prepare(`SELECT * FROM ${name}`).all().map(canonical).sort().join('\n')+'\n').digest('hex');}
const names=Object.keys(specs);
const schemaObjects=db=>canonical(db.prepare("SELECT type,name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name").all());

/**
 * Initial D1 must still be private/unbound and independently reconciled to
 * `initialSource`. Source must be effectively fenced before `finalSource` is
 * captured and must remain fenced through the public switch. New D1 sessions
 * are a hard blocker, not silently deleted by this planner. The caller must
 * verify that remote precondition separately immediately before applying.
 */
export function planRefresh(initialSource, finalSource) {
  const initial=convertSnapshot(initialSource);let final;
  try{
    final=convertSnapshot(finalSource);
    if(finalSource.snapshot_at<initialSource.snapshot_at)throw new Error('Final source snapshot precedes initial snapshot');
    if(finalSource.owner_user_id!==initialSource.owner_user_id)throw new Error('Immutable source owner changed; do not apply');
    const diffs=Object.fromEntries(names.map(name=>[name,diffRows(initialSource.tables[name],finalSource.tables[name],specs[name][1])]));
    const totals=Object.values(diffs).reduce((a,b)=>({inserted:a.inserted+b.inserted,deleted:a.deleted+b.deleted,changed:a.changed+b.changed}),{inserted:0,deleted:0,changed:0});
    const archiveChanged=Object.keys(final.manifest.archives).some(n=>canonical(final.manifest.archives[n])!==canonical(initial.manifest.archives[n]));
    const summary={from:initialSource.snapshot_at,to:finalSource.snapshot_at,tables:diffs,totals,archiveChanged,activeRows:Object.values(final.manifest.target).reduce((n,m)=>n+m.count,0)};
    if(!Object.values(totals).some(n=>n!==0))return {summary,sql:null,etag:null,localExactReplay:true};
    if(schemaObjects(initial.db)!==schemaObjects(final.db))throw new Error('Target schema differs between snapshots');

    // Target is still unused. Full replacement avoids order/cascade subtleties
    // of sparse UPDATEs and handles duplicate private audit rows exactly.
    // Reverse dependency order deletes; forward order inserts. Crucially the
    // existing upcoming-check trigger sees no topic during historical progress
    // insertion, preserving valid historical checked-upcoming rows.
    const statements=names.slice().reverse().map(name=>`DELETE FROM ${name};`);
    for(const name of names){
      const rows=final.db.prepare(`SELECT * FROM ${name}`).all(), cols=final.db.prepare(`PRAGMA table_info(${name})`).all().map(c=>c.name);
      for(const row of rows){const s=`INSERT INTO ${name}(${cols.join(',')}) VALUES(${cols.map(k=>sqlValue(row[k])).join(',')});`;if(Buffer.byteLength(s)>100000)throw new Error('Replacement statement exceeds D1 import bound');statements.push(s);}
    }
    const sql=Buffer.from(statements.join('\n')+'\n','utf8');
    // Replay exact SQL locally against the original snapshot, not a blank DB.
    initial.db.exec('BEGIN');
    try{
      initial.db.exec(sql.toString('utf8'));
      if(initial.db.prepare('PRAGMA foreign_key_check').all().length||initial.db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw new Error('Local replacement failed FK/integrity checks');
      for(const name of [...names,'sessions','oauth_states'])if(rowHash(initial.db,name)!==rowHash(final.db,name))throw new Error(`Local replacement row parity failed: ${name}`);
      if(schemaObjects(initial.db)!==schemaObjects(final.db))throw new Error('Local replacement schema parity failed');
      initial.db.exec('COMMIT');
    }catch(error){initial.db.exec('ROLLBACK');throw error;}
    return {summary,sql,etag:createHash('md5').update(sql).digest('hex'),localExactReplay:true};
  }finally{initial.db.close();final?.db.close();}
}
