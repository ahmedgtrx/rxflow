// Offline-only conversion. Never connects to PostgreSQL, D1, or the network.
import { DatabaseSync, backup } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, openSync, closeSync, realpathSync, lstatSync, existsSync, unlinkSync } from 'node:fs';
import { dirname, resolve, join, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

const schema = readFileSync(new URL('./migrations/0001_rxflow.sql', import.meta.url), 'utf8');
const repo = fileURLToPath(new URL('../', import.meta.url));
const term = /^(?:101|102|201|202|301|302|401|402|501|502)$/;
// PostgreSQL's UUID text output is lowercase; requiring that canonical form
// prevents two case variants of a single logical UUID entering SQLite.
const id = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const sourceVersion = 1;
const maxInputBytes = 128 * 1024 * 1024;
const fields = (s) => Object.fromEntries(s.trim().split(/\s+/).map(pair=>pair.split(':')));
// Order is intentional: old upcoming checks are inserted before topics.
const progress = name => fields(`user_id:uuid ${name}:nonempty semester:semester completed_at:stamp`);
export const specs = {
  users: [fields('id:uuid google_sub:subject email:email full_name:text? avatar_url:text? created_at:stamp'), ['id']],
  profiles: [fields('id:uuid full_name:text? avatar_url:text? semester:semester? migrated_at:stamp? created_at:stamp updated_at:stamp'), ['id']],
  site_admins: [fields('user_id:uuid added_by:text? created_at:stamp semesters:terms?'), ['user_id']],
  lecture_progress: [progress('lecture_id'), ['user_id','lecture_id']],
  assignment_progress: [progress('assignment_id'), ['user_id','assignment_id']],
  news_progress: [progress('news_id'), ['user_id','news_id']],
  topic_progress: [progress('topic_id'), ['user_id','topic_id']],
  news_topics: [fields('id:nonempty semester:semester kind:kind subject_id:text? lecture_id:text? title:text note:text? sheet_url:text? sheet_label:text? audio_url:text? telegram_url:text? position:int hidden:bool updated_at:stamp updated_by:null exam_scope:examScope? branch:text? telegram_sheet_url:text? status:status lecture_date:date? links:links'), ['id']],
  news_items: [fields('id:nonempty semester:semester title:text body:text? link_url:text? link_label:text? position:int hidden:bool updated_at:stamp updated_by:null subject_ids:strings?'), ['id']],
  news_imports: [fields('semester:semester imported_at:stamp'), ['semester']],
  assignments: [fields('id:nonempty semester:semester title:nonempty due_date:date subject_id:text? description:text? link_url:text? hidden:bool'), ['id']],
  exam_schedule: [fields('id:uuid semester:semester subject_id:nonempty exam_type:examType exam_date:date'), ['id']],
  mcq_answers: [fields('user_id:uuid question_key:nonempty semester:termOrBlank set_key:text set_name:text last_correct:bool wrong_count:uint first_wrong_at:stamp? last_answered_at:stamp mastered_at:stamp?'), ['user_id','question_key']],
  mcq_miss_receipts: [fields('user_id:uuid miss_id:uuid'), ['user_id','miss_id']],
  news_edits: [fields('entity:text entry_id:text edited_at:stamp editor:text'), []],
  push_config: [fields('singleton:true public_key:vapid'), ['singleton']],
  push_devices: [fields('id:uuid owner_id:uuid endpoint:endpoint keys:pushKeys prefs:pushPrefs registered:stamp'), ['id']],
  push_batches: [fields('id:uuid semester:semester category:category subject:text created:stamp ready:stamp expanded:bool'), ['id']],
  push_sources: [fields('entity:pushEntity source_id:nonempty batch:uuid? added_at:stamp'), ['entity','source_id']],
  push_jobs: [fields('batch:uuid device:uuid due:stamp attempts:uint lease:uuid?'), ['batch','device']]
};
const archives = {
  news_topics_links_backup: [fields('id:text? semester:text? sheet_url:text? sheet_label:text? audio_url:text? telegram_sheet_url:text? telegram_url:text? snapshot_at:stamp?'), []],
  news_topics_telegram_backup_20261220: [fields('id:text? telegram_sheet_url:text? telegram_url:text?'), []]
};
const plainObject = x=>x!==null && typeof x==='object' && !Array.isArray(x) && Object.getPrototypeOf(x)===Object.prototype;
function fail(path, reason) { throw new Error(`${path}: ${reason}`); }
function exact(value, keys, path) {
  if (!plainObject(value) || Object.keys(value).length!==keys.length || keys.some(k=>!Object.hasOwn(value,k))) fail(path,'unexpected or missing field');
}
function dateOK(s) {
  if (typeof s!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y,m,d]=s.split('-').map(Number);
  const leap=y%4===0&&(y%100!==0||y%400===0);
  return y>=1 && m>=1 && m<=12 && d>=1 && d<=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][m-1];
}
function stampOK(s) {
  return typeof s==='string' && /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d\.\d{6}Z$/.test(s) && dateOK(s.slice(0,10));
}
const isText = x=>typeof x==='string' && !x.includes('\u0000');
const nonempty = x=>isText(x) && x.trim().length>0;
const oneOf = (v, values)=>values.includes(v);
function typeOK(v,t) {
  if(t.endsWith('?')) return v===null||typeOK(v,t.slice(0,-1));
  switch(t) {
    case 'text': return isText(v);
    case 'nonempty': return nonempty(v);
    case 'uuid': return typeof v==='string'&&id.test(v);
    case 'subject': return nonempty(v)&&v.length<=255&&!/[\s\u0000-\u001f\u007f]/u.test(v);
    case 'email': return isText(v)&&v.length<=320&&/^[^\s@]+@[^\s@]+$/u.test(v);
    case 'date': return dateOK(v);
    case 'stamp': return stampOK(v);
    case 'semester': return typeof v==='string'&&term.test(v);
    case 'termOrBlank': return v===''||typeOK(v,'semester');
    case 'int': return Number.isInteger(v)&&v>=-2147483648&&v<=2147483647;
    case 'uint': return Number.isSafeInteger(v)&&v>=0&&v<=2147483647;
    case 'bool': return typeof v==='boolean';
    case 'true': return v===true;
    case 'null': return v===null;
    case 'terms': return Array.isArray(v)&&v.every(x=>typeOK(x,'semester'));
    case 'strings': return Array.isArray(v)&&v.every(x=>isText(x));
    case 'kind': return oneOf(v,['lecture','clinical']);
    case 'status': return oneOf(v,['covered','upcoming']);
    case 'examScope': return oneOf(v,['midterm','final','both']);
    case 'examType': return oneOf(v,['midterm','final','practical']);
    case 'category': return oneOf(v,['topics','subject_news','general_news']);
    case 'pushEntity': return oneOf(v,['news_topics','news_items']);
    case 'vapid': return typeof v==='string'&&/^B[A-Za-z0-9_-]{86}$/.test(v);
    case 'endpoint': return typeof v==='string'&&v.length<=2048&&/^https:\/\/(?:fcm\.googleapis\.com\/(?:fcm\/send|wp)\/|web\.push\.apple\.com\/|updates\.push\.services\.mozilla\.com\/wpush\/v[12]\/)[A-Za-z0-9_:-]{16,}$/.test(v);
    case 'pushKeys': return plainObject(v)&&Object.keys(v).length===2&&typeof v.auth==='string'&&/^[A-Za-z0-9_-]{22}$/.test(v.auth)&&typeOK(v.p256dh,'vapid');
    case 'pushPrefs': return plainObject(v)&&Object.keys(v).length===3&&['topics','subject_news','general_news'].every(k=>typeof v[k]==='boolean');
    // Known wire fields are strings. Refuse unrecognized extensions rather than
    // round a large JSON number or silently alter an unexpected source shape.
    case 'links': return Array.isArray(v)&&v.every(x=>plainObject(x)&&Object.keys(x).every(k=>['kind','url','label'].includes(k))&&['drive','telegram','youtube','sharepoint'].includes(x.kind)&&isText(x.url)&&(!Object.hasOwn(x,'label')||x.label===null||isText(x.label)));
    default: throw new Error('unknown schema type');
  }
}
function canonical(v) {
  if(v===null||typeof v!=='object') return JSON.stringify(v);
  if(Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  return `{${Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')}}`;
}
function hash(lines) {
  const h=createHash('sha256');
  for(const line of lines.sort()) h.update(line+'\n','utf8');
  return h.digest('hex');
}
function manifestFor(rows, columns, keys, path) {
  if(!Array.isArray(rows)) fail(path,'expected row array');
  const names=Object.keys(columns), nulls=Object.fromEntries(names.map(k=>[k,0]));
  const pk=[];
  for(let i=0;i<rows.length;i++) {
    const row=rows[i], here=`${path}[${i}]`;
    exact(row,names,here);
    for(const [k,t] of Object.entries(columns)) {
      if(!typeOK(row[k],t)) fail(`${here}.${k}`,'invalid field type or value');
      if(row[k]===null) nulls[k]++;
    }
    if(keys.length) pk.push(canonical(keys.map(k=>row[k])));
  }
  const distinct=new Set(pk).size;
  if(keys.length&&distinct!==rows.length) fail(path,'duplicate primary key');
  return {count:rows.length, primary_key_count:keys.length?distinct:null, primary_key_sha256:keys.length?hash(pk):null, null_counts:nulls, rows_sha256:hash(rows.map(canonical))};
}
const diagnostics = ['users','google_identities','mapped_users','sub_mismatch','unverified_google_email','admins','unresolved_admins','owner_matches','admin_email_mismatch'];
const jsonType = t=>['terms','strings','links','pushKeys','pushPrefs'].includes(t.replace(/\?$/,''));
function encode(v,t) { return v===null?null:jsonType(t)?canonical(v):t==='bool'||t==='true'?Number(v):v; }
function decode(v,t) { return v===null?null:jsonType(t)?JSON.parse(v):t==='bool'||t==='true'?v===1:v; }

export function convertSnapshot(source) {
  exact(source,['version','snapshot_at','owner_user_id','diagnostics','tables','archives'],'snapshot');
  if(source.version!==sourceVersion||!stampOK(source.snapshot_at)||!typeOK(source.owner_user_id,'uuid')) fail('snapshot','unsupported version or invalid capture metadata');
  exact(source.diagnostics,diagnostics,'diagnostics');
  if(!diagnostics.every(k=>typeOK(source.diagnostics[k],'uint'))) fail('diagnostics','invalid counts');
  const d=source.diagnostics;
  if(d.users<1||d.users!==d.google_identities||d.users!==d.mapped_users||d.sub_mismatch||d.unverified_google_email||d.unresolved_admins||d.admin_email_mismatch||d.owner_matches!==1) fail('diagnostics','identity or admin mapping is not uniquely verified');
  exact(source.tables,Object.keys(specs),'tables');
  exact(source.archives,Object.keys(archives),'archives');
  const before={}, archiveManifest={};
  for(const [name,[cols,keys]] of Object.entries(specs)) before[name]=manifestFor(source.tables[name],cols,keys,`tables.${name}`);
  for(const [name,[cols,keys]] of Object.entries(archives)) archiveManifest[name]=manifestFor(source.archives[name],cols,keys,`archives.${name}`);
  if(before.users.count!==d.users||before.site_admins.count!==d.admins||before.profiles.count!==d.users) fail('diagnostics','identity/profile/admin count mismatch');
  if(new Set(source.tables.users.map(x=>x.google_sub)).size!==d.users) fail('tables.users','duplicate Google subject');
  if(!source.tables.users.some(x=>x.id===source.owner_user_id)||!source.tables.site_admins.some(x=>x.user_id===source.owner_user_id&&x.semesters===null)) fail('tables.site_admins','owner identity or unrestricted owner role absent');
  if(source.tables.push_config.length>1) fail('tables.push_config','singleton duplicated');
  const db=new DatabaseSync(':memory:');
  try {
    db.exec(schema);
    db.exec('BEGIN');
    for(const [name,[cols]] of Object.entries(specs)) {
      const keys=Object.keys(cols), stmt=db.prepare(`INSERT INTO ${name}(${keys.join(',')}) VALUES(${keys.map(()=>'?').join(',')})`);
      for(let i=0;i<source.tables[name].length;i++) {
        const row=source.tables[name][i];
        try { stmt.run(...keys.map(k=>encode(row[k],cols[k]))); }
        catch { fail(`tables.${name}[${i}]`,'database constraint/FK failed'); }
      }
    }
    if(db.prepare('PRAGMA foreign_key_check').all().length) fail('database','foreign key violations');
    if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok') fail('database','integrity check failed');
    const after={};
    for(const [name,[cols,keys]] of Object.entries(specs)) {
      const columnNames=Object.keys(cols);
      const actual=db.prepare(`SELECT ${columnNames.join(',')} FROM ${name}`).all().map(row=>Object.fromEntries(columnNames.map(k=>[k,decode(row[k],cols[k])])));
      after[name]=manifestFor(actual,cols,keys,`converted.${name}`);
      if(canonical(before[name])!==canonical(after[name])) fail(`converted.${name}`,'row parity failed');
    }
    for(const name of ['sessions','oauth_states']) if(db.prepare(`SELECT count(*) n FROM ${name}`).get().n) fail(name,'transient auth state must be empty');
    db.exec('COMMIT');
    return {db,manifest:{version:sourceVersion,snapshot_at:source.snapshot_at,owner_user_id:source.owner_user_id,source:before,target:after,archives:archiveManifest,checks:{foreign_keys:true,integrity:true,row_parity:true,empty_transient_auth:true}}};
  } catch(error) { db.close(); throw error; }
}

function inside(path, root) { const r=relative(root,path); return r===''||(!r.startsWith('..'+(process.platform==='win32'?'\\':'/'))&&r!=='..'&&!isAbsolute(r)); }
function safeFile(filename, existing) {
  if(!isAbsolute(filename)) fail('paths','require explicit absolute paths outside repositories');
  const full=resolve(filename), parent=realpathSync(dirname(full));
  const path=join(parent,full.split(/[\\/]/).at(-1));
  if(inside(path,realpathSync(repo))) fail('paths','repository path prohibited');
  for(let p=parent;;p=dirname(p)) {
    if(existsSync(join(p,'.git'))) fail('paths','Git repository path prohibited');
    if(dirname(p)===p) break;
  }
  // Refuse symlinks/reparse-point inputs or a preexisting output. Operator must
  // supply a private directory with suitable OS ACL; chmod alone is not Windows ACL.
  if(existing) {
    const stat=lstatSync(path);
    if(!stat.isFile()||stat.isSymbolicLink()||realpathSync(path)!==path||stat.size>maxInputBytes) fail('paths','input not a bounded ordinary private file');
    if(process.platform!=='win32'&&(stat.mode&0o077)) fail('paths','input permissions must exclude group/others');
  } else if(existsSync(path)) fail('paths','output already exists; refusing overwrite');
  return path;
}

export async function run(input,output,manifestPath) {
  input=safeFile(input,true); output=safeFile(output,false); manifestPath=safeFile(manifestPath,false);
  if(new Set([input,output,manifestPath]).size!==3) fail('paths','paths must be distinct');
  let source;
  try { source=JSON.parse(readFileSync(input,'utf8')); } catch { fail('input','invalid JSON'); }
  const {db,manifest}=convertSnapshot(source);
  let madeDB=false,madeManifest=false;
  try {
    closeSync(openSync(output,'wx',0o600)); madeDB=true;
    await backup(db,output);
    const target=new DatabaseSync(output,{readOnly:true});
    try {
      if(target.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||target.prepare('PRAGMA foreign_key_check').all().length) fail('output','backup integrity/FK check failed');
      for(const [name,[cols,keys]] of Object.entries(specs)) {
        const c=Object.keys(cols), rows=target.prepare(`SELECT ${c.join(',')} FROM ${name}`).all().map(row=>Object.fromEntries(c.map(k=>[k,decode(row[k],cols[k])])));
        if(canonical(manifest.target[name])!==canonical(manifestFor(rows,cols,keys,`output.${name}`))) fail(`output.${name}`,'on-disk row parity failed');
      }
    } finally {target.close();}
    // Private manifest includes only hashes/counts and the owner ID. Never log it.
    const handle=openSync(manifestPath,'wx',0o600); madeManifest=true;
    try { writeFileSync(handle,JSON.stringify(manifest,null,2)+'\n','utf8'); } finally {closeSync(handle);}
  } catch { if(madeManifest) unlinkSync(manifestPath); if(madeDB) unlinkSync(output); fail('output','conversion artifact creation failed; no completed output retained'); }
  finally { db.close(); }
  return {tables:Object.keys(specs).length,archives:Object.keys(archives).length};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  if(process.argv.length!==5) { console.error('Usage: node import-snapshot.mjs ABSOLUTE_PRIVATE_INPUT_JSON ABSOLUTE_NEW_SQLITE ABSOLUTE_NEW_MANIFEST_JSON'); process.exitCode=2; }
  else try { const result=await run(...process.argv.slice(2)); console.log(`Offline conversion verified (${result.tables} active source tables; ${result.archives} private archive manifests).`); }
  catch(error) { console.error(error.message); process.exitCode=1; }
}
