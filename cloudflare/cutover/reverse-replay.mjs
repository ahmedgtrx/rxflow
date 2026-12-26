// Offline rollback planner. No network, no filesystem, no executable CLI.
// Journal and D1 projection must come from an independently verified, frozen
// target snapshot; current source projection must come from the frozen source.
// Returned projected rows/SQL staging statements are private data. Protect in
// memory/DPAPI; never log, publish, or run without the reviewed rollback fence.
import { convertSnapshot,specs } from '../import-snapshot.mjs';

const names=Object.keys(specs), jsonColumns=new Set(['terms','strings','links','pushKeys','pushPrefs']);
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function canonical(v){if(v===null||typeof v!=='object')return JSON.stringify(v);if(Array.isArray(v))return `[${v.map(canonical).join(',')}]`;return `{${Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')}}`;}
function exact(x,keys){return plain(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));}
const same=(a,b)=>canonical(a)===canonical(b);
const rowsEqual=(a,b)=>same(a.map(canonical).sort(),b.map(canonical).sort());
function fail(message){throw new Error(message);}
function projection(db){return Object.fromEntries(names.map(name=>[name,db.prepare(`SELECT ${Object.keys(specs[name][0]).join(',')} FROM ${name}`).all()]));}
function keyFor(name,row){const keys=specs[name][1].length?specs[name][1]:Object.keys(specs[name][0]);return keys.map(k=>row[k]);}
function decode(row,cols){return Object.fromEntries(Object.entries(cols).map(([k,t])=>{let v=row[k];if(v===null)return [k,null];if(jsonColumns.has(t.replace(/\?$/,''))){if(typeof v!=='string')fail(`Journal ${k}: expected SQLite JSON text`);v=JSON.parse(v);}else if(t==='bool'||t==='true'){if(v!==0&&v!==1)fail(`Journal ${k}: invalid SQLite boolean`);v=Boolean(v);}return [k,v];}));}
function hexText(v){return `convert_from(decode('${Buffer.from(v,'utf8').toString('hex')}','hex'),'UTF8')`;}
function sqlValue(v,t){if(v===null)return 'NULL';t=t.replace(/\?$/,'');if(t==='bool'||t==='true')return v?'TRUE':'FALSE';if(t==='int'||t==='uint')return String(v);if(t==='terms'||t==='strings')return `ARRAY[${v.map(hexText).join(',')}]::text[]`;if(jsonColumns.has(t))return `${hexText(canonical(v))}::jsonb`;if(t==='uuid')return `${hexText(v)}::uuid`;if(t==='stamp')return `${hexText(v)}::timestamptz`;if(t==='date')return `${hexText(v)}::date`;return hexText(v);}
function sourceName(name){if(name==='news_edits')return 'private.news_edits';if(name.startsWith('push_'))return 'rx_push.'+name.slice(5);return 'public.'+name;}
function sourceRows(snapshot,name,users){const cols={...specs[name][0]}, rows=snapshot.tables[name];if(name!=='site_admins')return {cols,rows};delete cols.user_id;return {cols:{email:'email',...cols},rows:rows.map(r=>{const {user_id,...rest}=r;const u=users.get(user_id);if(!u)fail('Admin maps to unknown original source UUID');return {email:u.email.toLowerCase(),...rest};})};}

/**
 * Returns reviewed source staging SQL, not a ready-to-run transaction. A
 * separate rollback operator must use the exact source locks/fence checks,
 * compare staging baseline against source INSIDE that lock transaction, and
 * disable only instant_announcement while replaying (see CUTOVER-REVIEW.md).
 * Never run SQL or share rows on its own. New identity or VAPID config drift
 * refuses automated rollback because Supabase Auth/secrets cannot be rebuilt.
 */
export function planReverseReplay(baselineSource,currentSource,journal,finalD1Projection){
  const base=convertSnapshot(baselineSource);let current,rebuilt;
  try{
    current=convertSnapshot(currentSource);
    if(currentSource.snapshot_at<baselineSource.snapshot_at||currentSource.owner_user_id!==baselineSource.owner_user_id||!same(base.manifest.source,current.manifest.source)||!same(base.manifest.archives,current.manifest.archives))fail('Frozen source drifted from rollback baseline; manual reconciliation required');
    const expected=projection(base.db);if(!exact(finalD1Projection,names))fail('Incomplete independent D1 projection');
    if(!Array.isArray(journal))fail('Missing rollback journal');
    let previous=0;
    for(const event of journal){
      if(!exact(event,['seq','entity','operation','old_key','new_key','before_json','after_json','recorded_at'])||!Number.isSafeInteger(event.seq)||event.seq!==previous+1||!names.includes(event.entity)||!['insert','update','delete'].includes(event.operation)||typeof event.recorded_at!=='string')fail('Journal gap or unknown event');
      previous=event.seq;const name=event.entity,cols=Object.keys(specs[name][0]);
      if(name==='users')fail('D1 identity changes cannot be safely reverse-replayed into managed Supabase Auth');
      if(name==='push_config')fail('VAPID configuration changed; secure secret/keypair rollback review required');
      let before,after,oldKey,newKey;try{before=event.before_json===null?null:JSON.parse(event.before_json);after=event.after_json===null?null:JSON.parse(event.after_json);oldKey=event.old_key===null?null:JSON.parse(event.old_key);newKey=event.new_key===null?null:JSON.parse(event.new_key);}catch{fail('Malformed private journal JSON');}
      if((event.operation==='insert'&&(before!==null||oldKey!==null||!exact(after,cols)||!same(keyFor(name,after),newKey)))||
         (event.operation==='delete'&&(after!==null||newKey!==null||!exact(before,cols)||!same(keyFor(name,before),oldKey)))||
         (event.operation==='update'&&(!exact(before,cols)||!exact(after,cols)||!same(keyFor(name,before),oldKey)||!same(keyFor(name,after),newKey))))fail(`Invalid journal event shape/key for ${name}`);
      const rows=expected[name],pk=specs[name][1];
      if(before){const i=rows.findIndex(r=>same(keyFor(name,r),oldKey)&&same(r,before));if(i<0)fail(`Journal before-image mismatch: ${name}`);rows.splice(i,1);}
      if(after){if(pk.length&&rows.some(r=>same(keyFor(name,r),newKey)))fail(`Journal primary-key conflict: ${name}`);rows.push(after);}
    }
    for(const name of names){if(!Array.isArray(finalD1Projection[name])||!finalD1Projection[name].every(r=>exact(r,Object.keys(specs[name][0])))||!rowsEqual(expected[name],finalD1Projection[name]))fail(`Independent D1 snapshot does not match journal replay: ${name}`);}
    const projected={...baselineSource,snapshot_at:currentSource.snapshot_at,tables:Object.fromEntries(names.map(n=>[n,expected[n].map(r=>decode(r,specs[n][0]))]))};projected.diagnostics={...baselineSource.diagnostics,admins:projected.tables.site_admins.length};
    rebuilt=convertSnapshot(projected); // strict field types, IDs, FK and source projection parity
    const userMap=new Map(projected.tables.users.map(u=>[u.id,u]));
    // Only app tables, not managed auth, original backup tables, or VAPID
    // config. Keep original user UUIDs. Exact rows go into session-temp staging
    // (same PostgreSQL types), never directly into public tables.
    const writable=names.filter(n=>n!=='users'&&n!=='push_config');
    const statements=[];
    // Immutable managed identity projection and excluded source archives/config
    // are also checked under the operator's source locks before any mutation.
    statements.push('CREATE TEMP TABLE rx_baseline_users(id uuid,google_sub text,email text,full_name text,avatar_url text,created_at timestamptz) ON COMMIT DROP;');
    const userCols=specs.users[0], userNames=Object.keys(userCols);
    for(const row of baselineSource.tables.users)statements.push(`INSERT INTO pg_temp.rx_baseline_users(${userNames.join(',')}) VALUES(${userNames.map(k=>sqlValue(row[k],userCols[k])).join(',')});`);
    const identitySQL="SELECT u.id,i.provider_id AS google_sub,u.email,u.raw_user_meta_data->>'full_name' AS full_name,u.raw_user_meta_data->>'avatar_url' AS avatar_url,u.created_at FROM auth.users u JOIN auth.identities i ON i.user_id=u.id AND i.provider='google'";
    statements.push(`DO $$ BEGIN IF (SELECT count(*) FROM auth.users)<>(SELECT count(*) FROM pg_temp.rx_baseline_users) OR EXISTS(SELECT 1 FROM auth.identities i WHERE i.provider='google' AND (i.provider_id IS DISTINCT FROM i.identity_data->>'sub' OR i.identity_data->>'email_verified' IS DISTINCT FROM 'true')) OR EXISTS((${identitySQL} EXCEPT ALL SELECT * FROM pg_temp.rx_baseline_users) UNION ALL (SELECT * FROM pg_temp.rx_baseline_users EXCEPT ALL ${identitySQL})) OR public.rx_owner_email() IS DISTINCT FROM ${hexText(userMap.get(baselineSource.owner_user_id).email.toLowerCase())} THEN RAISE EXCEPTION 'Rollback managed identity baseline drift'; END IF; END $$;`);
    const excluded=[['push_config',sourceName('push_config'),specs.push_config[0],baselineSource.tables.push_config],
      ['news_topics_links_backup','public.news_topics_links_backup',{id:'text?',semester:'text?',sheet_url:'text?',sheet_label:'text?',audio_url:'text?',telegram_sheet_url:'text?',telegram_url:'text?',snapshot_at:'stamp?'},baselineSource.archives.news_topics_links_backup],
      ['news_topics_telegram_backup_20261220','public.news_topics_telegram_backup_20261220',{id:'text?',telegram_sheet_url:'text?',telegram_url:'text?'},baselineSource.archives.news_topics_telegram_backup_20261220]];
    for(const [n,target,fields,rows] of excluded){const keys=Object.keys(fields),temp=`pg_temp.rx_baseline_${n}`;statements.push(`CREATE TEMP TABLE rx_baseline_${n} (LIKE ${target} INCLUDING DEFAULTS) ON COMMIT DROP;`);for(const row of rows)statements.push(`INSERT INTO ${temp}(${keys.join(',')}) VALUES(${keys.map(k=>sqlValue(row[k],fields[k])).join(',')});`);statements.push(`DO $$ BEGIN IF EXISTS((SELECT ${keys.join(',')} FROM ${target} EXCEPT ALL SELECT ${keys.join(',')} FROM ${temp}) UNION ALL (SELECT ${keys.join(',')} FROM ${temp} EXCEPT ALL SELECT ${keys.join(',')} FROM ${target})) THEN RAISE EXCEPTION 'Rollback excluded source baseline drift: ${n}'; END IF; END $$;`);}
    for(const n of writable){
      const target=sourceName(n), before=sourceRows(baselineSource,n,userMap), after=sourceRows(projected,n,userMap), keys=Object.keys(before.cols);
      for(const [prefix,record] of [['baseline',before],['final',after]]){
        const temp=`pg_temp.rx_${prefix}_${n}`;
        statements.push(`CREATE TEMP TABLE rx_${prefix}_${n} (LIKE ${target} INCLUDING DEFAULTS) ON COMMIT DROP;`);
        for(const row of record.rows)statements.push(`INSERT INTO ${temp}(${keys.join(',')}) VALUES(${keys.map(k=>sqlValue(row[k],record.cols[k])).join(',')});`);
      }
      // Multiset equality preserves duplicate private audit rows. No raw values
      // returned. Baseline assertion must execute with source locks held.
      statements.push(`DO $$ BEGIN IF EXISTS((SELECT ${keys.join(',')} FROM ${target} EXCEPT ALL SELECT ${keys.join(',')} FROM pg_temp.rx_baseline_${n}) UNION ALL (SELECT ${keys.join(',')} FROM pg_temp.rx_baseline_${n} EXCEPT ALL SELECT ${keys.join(',')} FROM ${target})) THEN RAISE EXCEPTION 'Rollback baseline drift: ${n}'; END IF; END $$;`);
    }
    // The apply statements are intentionally separate from staging; the operator
    // must verify all baseline checks, then remove the exact source fence within
    // the locked transaction, disable only instant_announcement, and apply.
    const apply=[...writable.slice().reverse().map(n=>`DELETE FROM ${sourceName(n)};`)];
    for(const n of writable){const cols=Object.keys(sourceRows(projected,n,userMap).cols).join(',');apply.push(`INSERT INTO ${sourceName(n)}(${cols}) SELECT ${cols} FROM pg_temp.rx_final_${n};`);}
    for(const n of writable){const target=sourceName(n),cols=Object.keys(sourceRows(projected,n,userMap).cols).join(',');apply.push(`DO $$ BEGIN IF EXISTS((SELECT ${cols} FROM ${target} EXCEPT ALL SELECT ${cols} FROM pg_temp.rx_final_${n}) UNION ALL (SELECT ${cols} FROM pg_temp.rx_final_${n} EXCEPT ALL SELECT ${cols} FROM ${target})) THEN RAISE EXCEPTION 'Rollback final parity failed: ${n}'; END IF; END $$;`);}
    const counts=Object.fromEntries(names.map(n=>[n,projected.tables[n].length]));
    return {summary:{journalEvents:journal.length,tables:counts,sourceBaselineExact:true,journalReplayExact:true,validatedProjection:true},stagingSql:statements.join('\n'),applySql:apply.join('\n')};
  }finally{base.db.close();current?.db.close();rebuilt?.db.close();}
}
