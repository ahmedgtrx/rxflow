/* The content API deliberately exposes only the operations the RxFlow client
 * already uses. D1 has no RLS: bind identity/scope inside every mutating SQL
 * statement, including both the old and new semester when moving an exam. */
import {enqueuePushStatements} from './push.mjs';
const semesters = new Set(['101','102','201','202','301','302','401','402','501','502']);
const schema = {
  news_topics: 'id semester kind subject_id lecture_id title note sheet_url sheet_label audio_url telegram_url telegram_sheet_url exam_scope branch position hidden updated_at links status lecture_date',
  news_items: 'id semester title body link_url link_label position hidden updated_at subject_ids',
  news_imports: 'semester imported_at',
  assignments: 'id semester title due_date subject_id description link_url hidden',
  exam_schedule: 'id semester subject_id exam_type exam_date',
  site_admins: 'email semesters created_at'
};
const fields = Object.fromEntries(Object.entries(schema).map(([k,v]) => [k, v.split(' ')]));
const audited = new Set(['news_topics','news_items']);
const jsonFields = new Set(['links','subject_ids','semesters']);
const hiddenTables = new Set(['news_topics','news_items','assignments']);
const own = (x, key) => Object.prototype.hasOwnProperty.call(x,key);
const plainObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const stamp = () => new Date().toISOString().replace('Z','000Z');
function fail(message, code='22023') { throw Object.assign(new Error(message), {publicCode:code}); }
function permit(value) { if (!value) fail('Semester admin access required.', '42501'); }
function validTerm(value) { if (!semesters.has(value)) fail('Invalid semester.'); return value; }
function text(value, max=4096, nullable=false) {
  if (nullable && value === null) return null;
  if (typeof value !== 'string' || value.length > max || (!nullable && !value.trim()) || value.includes('\0')) fail('Invalid text field.');
  return value;
}
function date(value, nullable=false) {
  if (nullable && value === null) return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail('Invalid date.');
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(+parsed) || parsed.toISOString().slice(0,10) !== value) fail('Invalid date.');
  return value;
}
function web(value, httpsOnly=false) {
  if (value === null) return null;
  text(value,8192);
  let url;
  try { url=new URL(value); } catch { fail('Invalid resource link.'); }
  if (url.username || url.password || !['https:', ...(httpsOnly ? [] : ['http:'])].includes(url.protocol)) fail('Invalid resource link.');
  return value;
}
function links(value) {
  if (!Array.isArray(value) || value.length > 100) fail('Invalid topic links.');
  return value.map(entry => {
    if (!plainObject(entry) || Object.keys(entry).some(k=>!['kind','url','label'].includes(k))) fail('Invalid topic link.');
    if(typeof entry.url!=='string') fail('Invalid topic link.');
    const u = new URL(web(entry.url,true));
    if (u.port) fail('Invalid topic link port.');
    const h = u.hostname.toLowerCase().replace(/^www\./,'');
    const permitted = {
      drive: ['drive.google.com','docs.google.com'].includes(h),
      telegram: ['t.me','telegram.me','telegram.org'].includes(h) && u.pathname !== '/',
      sharepoint: h==='sharepoint.com' || h.endsWith('.sharepoint.com') || h==='1drv.ms',
      youtube: (['youtube.com','m.youtube.com','music.youtube.com'].includes(h) &&
          ((u.pathname==='/watch' && /^[A-Za-z0-9_-]{11}$/.test(u.searchParams.get('v')??'')) ||
           (u.pathname==='/playlist' && /^[A-Za-z0-9_-]{12,}$/.test(u.searchParams.get('list')??'')) ||
           /^\/(shorts|embed|live|v)\/[A-Za-z0-9_-]{11}$/.test(u.pathname))) ||
          (h==='youtu.be' && /^\/[A-Za-z0-9_-]{11}$/.test(u.pathname))
    };
    if (!own(permitted,entry.kind) || !permitted[entry.kind]) fail('Invalid topic link host or type.');
    return {kind:entry.kind,url:entry.url,...(own(entry,'label')&&entry.label != null?{label:text(entry.label,120,true)}:{})};
  });
}
function valueFor(k,v,t) {
  if (k==='semester') return validTerm(v);
  if (k==='hidden') { if (typeof v !== 'boolean') fail('Invalid visibility.'); return +v; }
  if (k==='position') { if (!Number.isInteger(v)||v<-2147483648||v>2147483647) fail('Invalid position.'); return v; }
  if (k==='kind') { if (!['lecture','clinical'].includes(v)) fail('Invalid topic kind.'); return v; }
  if (k==='status') { if (!['covered','upcoming'].includes(v)) fail('Invalid topic status.'); return v; }
  if (k==='exam_scope') { if (v!==null&&!['midterm','final','both'].includes(v)) fail('Invalid exam scope.'); return v; }
  if (k==='exam_type') { if (!['midterm','final','practical'].includes(v)) fail('Invalid exam type.'); return v; }
  if (k==='lecture_date') return date(v,true);
  if (k==='exam_date'||k==='due_date') return date(v);
  if (k==='links') return JSON.stringify(links(v));
  if (k==='subject_ids') {
    if(v===null) return null;
    if(!Array.isArray(v)||v.length>100) fail('Invalid subject list.');
    return JSON.stringify(v.map(x=>text(x,256)));
  }
  if (k==='updated_at') { // Never trust client dates for edit attribution.
    return stamp();
  }
  if (k.endsWith('_url')) return web(v,t==='assignments');
  if (['id','title'].includes(k)||k==='subject_id'&&t==='exam_schedule') return text(v,k==='title'?2048:256);
  return text(v,['body','note','description'].includes(k)?100000:2048,true);
}
function normalizeRow(t,input,creating=false) {
  if (!plainObject(input)) fail('Invalid row.');
  const result={};
  for (const [k,v] of Object.entries(input)) {
    if (!fields[t].includes(k) || (!creating && k==='id')) fail('Field not writable.');
    result[k]=valueFor(k,v,t);
  }
  if (creating) {
    if(t==='exam_schedule'&&!result.id) result.id=crypto.randomUUID();
    if(!result.id||!result.semester) fail('Missing ID or semester.');
    const required=t==='exam_schedule'?['subject_id','exam_type','exam_date']:t==='assignments'?['title','due_date']:['title'];
    if(required.some(k=>!result[k])) fail('Missing required field.');
  }
  if (audited.has(t)) result.updated_at=stamp();
  if (t==='news_topics' && result.status==='covered' && result.lecture_date) fail('A covered topic cannot have a next lecture date.');
  if (!Object.keys(result).length) fail('No writable fields.');
  return result;
}
function decodeRows(rows) {
  return rows.map(row=>Object.fromEntries(Object.entries(row).map(([key,v])=>[key,
    jsonFields.has(key)&&v!==null?JSON.parse(v):key==='hidden'?Boolean(v):v])));
}
function selection(t,columns) {
  const selected=columns==null||columns==='*'?fields[t]:String(columns).split(',').map(s=>s.trim());
  if(!selected.length||selected.some(k=>!fields[t].includes(k))||new Set(selected).size!==selected.length) fail('Column not selectable.');
  return selected;
}
function predicates(t,filters=[],alias='') {
  if(!Array.isArray(filters)||filters.length>12) fail('Invalid filters.');
  const sql=[],params=[];
  for(const f of filters) {
    if(!plainObject(f)||!fields[t].includes(f.column)||f.op!=='eq'||f.value===null) fail('Filter not supported.');
    sql.push(`${alias}${f.column}=?`);
    params.push(f.column==='hidden'?valueFor('hidden',f.value,t):f.column==='semester'?validTerm(f.value):text(f.value,8192));
  }
  return {sql,params};
}
function scope(ctx, expr) {
  if (ctx.isOwner===true) return {sql:'1',params:[]};
  if (!ctx.user?.id) return {sql:'0',params:[]};
  return {sql:`EXISTS(SELECT 1 FROM site_admins sa WHERE sa.user_id=? AND (sa.semesters IS NULL OR EXISTS(SELECT 1 FROM json_each(sa.semesters) term WHERE term.value=${expr})))`,params:[ctx.user.id]};
}
function bind(db,sql,...params) { return db.prepare(sql).bind(...params); }
function where(parts) { return parts.length?' WHERE '+parts.join(' AND '):''; }
async function all(db,sql,...params) { return (await bind(db,sql,...params).all()).results??[]; }
function result(rows,single) {
  if(single==='single' && rows.length!==1 || single==='maybeSingle'&&rows.length>1) fail('Expected one row.', 'PGRST116');
  if(single==='single'||single==='maybeSingle') return {data:rows[0]??null,error:null};
  return {data:rows,error:null};
}
const success = data=>({data,error:null});
async function read(ctx) {
  const {db,table:t,filters=[],columns,order=[],limit,offset=0,single}=ctx;
  if(!ctx.user?.id&&!['news_topics','news_items'].includes(t)) fail('Sign in required.', '42501');
  if(t==='site_admins'&&!ctx.isOwner) fail('Owner access required.', '42501');
  const selected=selection(t,columns);
  const pred=predicates(t,filters);
  let from=t;
  if(t==='site_admins') from='(SELECT u.email,sa.semesters,sa.created_at FROM site_admins sa JOIN users u ON u.id=sa.user_id)';
  if(hiddenTables.has(t)) {
    const allowed=scope(ctx,`${t}.semester`);
    pred.sql.push(`(${t}.hidden=0 OR ${allowed.sql})`);pred.params.push(...allowed.params);
  }
  if(!Array.isArray(order)||order.length>4||order.some(x=>!plainObject(x)||!fields[t].includes(x.column)||typeof(x.ascending??true)!=='boolean')) fail('Invalid order.');
  const ordered=order.length?' ORDER BY '+order.map(x=>`${x.column} ${x.ascending===false?'DESC':'ASC'}`).join(', '):'';
  if(limit!=null&&(!Number.isInteger(limit)||limit<0||limit>10000)||!Number.isInteger(offset)||offset<0||offset>1000000) fail('Invalid range.');
  const rows=await all(db,`SELECT ${selected.join(',')} FROM ${from}${where(pred.sql)}${ordered} LIMIT ? OFFSET ?`,...pred.params,limit??10000,offset);
  return result(decodeRows(rows),single);
}
function audit(db,t,editor,predicate,params) {
  return bind(db,`INSERT INTO news_edits(entity,entry_id,edited_at,editor) SELECT ?,id,?,? FROM ${t}${where(predicate)}`,t,stamp(),editor.email,...params);
}
function auditAfter(db,t,editor,id) {
  return bind(db,'INSERT INTO news_edits(entity,entry_id,edited_at,editor) SELECT ?,?,?,? WHERE changes()>0',t,id,stamp(),editor.email);
}
function mutationResult(response,ctx) {
  return ctx.columns==null ? success(null) : result(decodeRows(response.results??[]),ctx.single);
}
async function mutate(ctx) {
  const {db,table:t,operation:op,args,filters=[],user,columns}=ctx;
  permit(user?.id);
  if(t==='site_admins') return adminWrite(ctx);
  if(t==='news_imports') fail('Use seed_news to import.', '42501');
  if(op==='delete' && t!=='exam_schedule') fail('Use the hide operation.', '42501');
  if(op==='upsert' && t!=='news_items') fail('Upsert not supported.');
  if(ctx.options!=null && (!plainObject(ctx.options)||Object.keys(ctx.options).some(k=>k!=='onConflict')||ctx.options.onConflict!=='id')) fail('Mutation options not supported.');
  const returning=columns==null?'':` RETURNING ${selection(t,columns).join(',')}`;
  if(op==='insert'||op==='upsert') {
    const row=normalizeRow(t,args,true);
    permit(await ctx.isAdmin(row.semester));
    const target=scope(ctx,'?');
    const existing=await all(db,`SELECT semester FROM ${t} WHERE id=?`,row.id);
    if(existing.length) permit(await ctx.isAdmin(existing[0].semester));
    const col=Object.keys(row),vals=Object.values(row);
    const prev=scope(ctx,`${t}.semester`);
    const conflict=op==='upsert'?` ON CONFLICT(id) DO UPDATE SET ${col.filter(k=>k!=='id').map(k=>`${k}=excluded.${k}`).join(',')} WHERE ${prev.sql}`:'';
    const values=[...vals,...target.params,...(ctx.isOwner===true?[]:[row.semester]),...(op==='upsert'?prev.params:[])];
    const query=bind(db,`INSERT INTO ${t} (${col.join(',')}) SELECT ${col.map(()=>'?').join(',')} WHERE ${target.sql}${conflict}${returning}`,...values);
    const guard={sql:target.sql,params:[...target.params,...(ctx.isOwner===true?[]:[row.semester])]};
    const statements=audited.has(t)?enqueuePushStatements(db,t,row,Date.now(),guard):[];
    const queryIndex=statements.length; statements.push(query);
    if(audited.has(t)) statements.push(auditAfter(db,t,user,row.id));
    const response=(await db.batch(statements))[queryIndex];
    if(!response.meta?.changes && !(response.results??[]).length) fail('Write permission changed. Please refresh.', '42501');
    return mutationResult(response,ctx);
  }
  if(!['update','delete'].includes(op)) fail('Operation not supported.');
  const id=filters.find(x=>x.column==='id'&&x.op==='eq')?.value;
  if(typeof id!=='string'||!id) fail('Only a single identified row may be modified.');
  const pred=predicates(t,filters);
  const current=await all(db,`SELECT semester FROM ${t} WHERE id=?`,id);
  if(current.length) permit(await ctx.isAdmin(current[0].semester));
  const actual=scope(ctx,`${t}.semester`);pred.sql.push(actual.sql);pred.params.push(...actual.params);
  const row=op==='update'?normalizeRow(t,args):null;
  if(row&&own(row,'semester')) {
    permit(await ctx.isAdmin(row.semester));
    const target=scope(ctx,'?');pred.sql.push(target.sql);pred.params.push(...target.params,...(ctx.isOwner===true?[]:[row.semester]));
  }
  const sql=op==='delete'?`DELETE FROM ${t}`:`UPDATE ${t} SET ${Object.keys(row).map(k=>k+'=?').join(',')}`;
  const statements=[];
  if(audited.has(t)) statements.push(audit(db,t,user,pred.sql,pred.params));
  statements.push(bind(db,sql+where(pred.sql)+returning,...(row?Object.values(row):[]),...pred.params));
  const responses=await db.batch(statements);
  const response=responses.at(-1);
  if(!response.meta?.changes&&!(response.results??[]).length){
    const latest=await all(db,`SELECT semester FROM ${t} WHERE id=?`,id);
    if(latest.length) permit(await ctx.isAdmin(latest[0].semester));
  }
  return mutationResult(response,ctx);
}
async function adminWrite(ctx) {
  const {db,args,operation,filters=[],user}=ctx;
  permit(ctx.isOwner===true);
  if(operation==='insert') {
    if(!plainObject(args)||Object.keys(args).some(k=>!['email','semesters','added_by'].includes(k))) fail('Invalid administrator.');
    const email=text(args.email,320).trim().toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Invalid email.');
    let terms=args.semesters;
    if(terms!==null&&(!Array.isArray(terms)||terms.length<1||terms.length>10||new Set(terms).size!==terms.length)) fail('Invalid administrator semesters.');
    if(terms!==null) terms=JSON.stringify(terms.map(validTerm));
    // New role assignment must resolve to an existing immutable, verified Google identity.
    const candidates=await all(db,'SELECT id FROM users WHERE lower(email)=? AND google_sub IS NOT NULL',email);
    if(candidates.length!==1) fail('The administrator must first sign in with a verified Google account.');
    await bind(db,'INSERT INTO site_admins(user_id,semesters,added_by,created_at) VALUES (?,?,?,?)',candidates[0].id,terms,user.email,stamp()).run();
    return success(null);
  }
  if(operation==='delete') {
    if(filters.length!==1||filters[0].column!=='email'||filters[0].op!=='eq') fail('An administrator email is required.');
    const email=text(filters[0].value,320).trim().toLowerCase();
    if(email===user.email.toLowerCase()) fail('The owner cannot be removed.', '42501');
    await bind(db,'DELETE FROM site_admins WHERE user_id IN (SELECT id FROM users WHERE lower(email)=?) AND user_id<>?',email,user.id).run();
    return success(null);
  }
  fail('Admin operation not supported.');
}
async function seedNews(ctx) {
  const {db,user,args}=ctx;
  if(!plainObject(args)) fail('Invalid import.');
  const semester=validTerm(args.p_semester);
  permit(user?.id&&await ctx.isAdmin(semester));
  const token=crypto.randomUUID(), now=stamp(), auth=scope(ctx,'?');
  const statements=[bind(db,`INSERT INTO news_imports(semester,imported_at,seed_token) SELECT ?,?,? WHERE ${auth.sql} ON CONFLICT(semester) DO NOTHING`,semester,now,token,...auth.params,...(ctx.isOwner===true?[]:[semester]))];
  for(const [t,source] of [['news_topics',args.p_topics],['news_items',args.p_items]]) {
    if(!Array.isArray(source)||source.length>5000) fail('Invalid import rows.');
    // Use one JSON argument instead of a statement per row; D1 has a bound-variable
    // limit. The marker, private audit and inserts are in a single D1 batch.
    let rows=source.map(input=>{
      const row=normalizeRow(t,{...input,semester},true);
      if(row.lecture_id===row.id) row.lecture_id=null;
      return row;
    });
    if(new Set(rows.map(row=>row.id)).size!==rows.length) fail('Duplicate import ID.');
    const cols=fields[t].filter(k=>rows.some(row=>own(row,k)));
    if(!rows.length) continue;
    const fallback={kind:'lecture',position:0,hidden:0,links:'[]',status:'covered'};
    rows=rows.map(row=>Object.fromEntries(cols.map(k=>[k,own(row,k)?row[k]:fallback[k]??null])));
    const encoded=JSON.stringify(rows);
    const marker='EXISTS(SELECT 1 FROM news_imports WHERE semester=? AND seed_token=?)';
    statements.push(bind(db,`INSERT INTO news_edits(entity,entry_id,edited_at,editor) SELECT ?,json_extract(value,'$.id'),?,? FROM json_each(?) j WHERE ${marker} AND NOT EXISTS(SELECT 1 FROM ${t} target WHERE target.id=json_extract(j.value,'$.id'))`,t,now,user.email,encoded,semester,token));
    statements.push(bind(db,`INSERT INTO ${t}(${cols.join(',')}) SELECT ${cols.map(k=>`json_extract(j.value,'$.${k}')`).join(',')} FROM json_each(?) j WHERE ${marker} ON CONFLICT(id) DO NOTHING`,encoded,semester,token));
  }
  const [marker]=await db.batch(statements);
  if(!marker.meta?.changes) permit(await ctx.isAdmin(semester));
  return success(null);
}
function ids(list) { return Array.isArray(list)&&list.length>=2&&list.length<=5000&&list.every(s=>typeof s==='string'&&s.trim()&&s.length<=256)&&new Set(list).size===list.length; }
async function reorder(ctx) {
  const {db,user,args}=ctx;
  if(!plainObject(args)) fail('Invalid reorder.');
  const semester=validTerm(args.p_semester);
  permit(user?.id&&await ctx.isAdmin(semester));
  const original=args.p_original_ids, ordered=args.p_ordered_ids;
  if(!ids(original)||!ids(ordered)||original.length!==ordered.length||!ordered.every(id=>original.includes(id))) fail('Expected a permutation of unique topic IDs.');
  const before=await all(db,'SELECT id,subject_id,branch,lecture_id,status,position FROM news_topics WHERE semester=? AND hidden=0 ORDER BY position,id',semester);
  const snapshot=before.map(row=>[row.id,row.subject_id??'',row.branch??'',row.lecture_id??'',...(row.status==='upcoming'?['upcoming']:[])]);
  const selected=before.filter(row=>original.includes(row.id));
  const conflict=()=>fail('Topics changed. Refresh and try again.', 'PT409');
  if(JSON.stringify(snapshot)!==JSON.stringify(args.p_snapshot)||JSON.stringify(selected.map(x=>x.id))!==JSON.stringify(original)) conflict();
  if(new Set(selected.map(x=>x.status)).size!==1) fail('Reorder upcoming and covered topics separately.');
  if(original.every((id,i)=>id===ordered[i])) return success(null);
  // CAS on the complete relevant snapshot, checked under the same write batch.
  // Materialize the old slot list so it cannot be recomputed mid-UPDATE.
  const auth=scope(ctx,'?');
  const cte=`WITH
    visible AS MATERIALIZED (SELECT id,subject_id,branch,lecture_id,status,position,
      count(*) OVER(PARTITION BY position) copies, row_number() OVER(ORDER BY position,id)-1 row_slot
      FROM news_topics WHERE semester=? AND hidden=0),
    mapping AS MATERIALIZED (SELECT a.value old_id,b.value new_id FROM json_each(?) a JOIN json_each(?) b ON a.key=b.key),
    current_snapshot AS MATERIALIZED (SELECT json_group_array(json(tuple)) snapshot FROM (
      SELECT CASE WHEN status='upcoming' THEN json_array(id,coalesce(subject_id,''),coalesce(branch,''),coalesce(lecture_id,''),'upcoming')
      ELSE json_array(id,coalesce(subject_id,''),coalesce(branch,''),coalesce(lecture_id,'')) END tuple FROM visible ORDER BY position,id)),
    desired AS MATERIALIZED (SELECT coalesce(m.new_id,v.id) id,
      CASE WHEN EXISTS(SELECT 1 FROM visible tied JOIN mapping x ON tied.id=x.old_id WHERE tied.copies>1) THEN v.row_slot ELSE v.position END slot
      FROM visible v LEFT JOIN mapping m ON m.old_id=v.id),
    guarded AS MATERIALIZED (SELECT d.id,d.slot FROM desired d JOIN visible v ON d.id=v.id
      WHERE d.slot<>v.position AND (SELECT snapshot FROM current_snapshot)=json(?) AND ${auth.sql})`;
  const params=[semester,JSON.stringify(original),JSON.stringify(ordered),JSON.stringify(snapshot),...auth.params,...(ctx.isOwner===true?[]:[semester])];
  const [_, updated]=await db.batch([
    bind(db,`${cte} INSERT INTO news_edits(entity,entry_id,edited_at,editor) SELECT 'news_topics',id,?,? FROM guarded`,...params,stamp(),user.email),
    bind(db,`${cte} UPDATE news_topics SET position=(SELECT slot FROM guarded WHERE guarded.id=news_topics.id) WHERE semester=? AND hidden=0 AND id IN(SELECT id FROM guarded) RETURNING id`,...params,semester)
  ]);
  if(!(updated.results??[]).length&&!updated.meta?.changes) conflict();
  return success(null);
}

/** Returns a PostgREST-shaped result or null for a different handler. */
export async function handleContent(ctx) {
  const {table,rpc,operation}=ctx;
  if(operation==='rpc'&&!['seed_news','reorder_topics'].includes(rpc)) return null;
  if(operation!=='rpc'&&!own(fields,table)) return null;
  try {
    if(operation==='rpc') return await (rpc==='seed_news'?seedNews(ctx):reorder(ctx));
    if(operation==='select') return await read(ctx);
    return await mutate(ctx);
  } catch(error) {
    if(error.publicCode) return {data:null,error:{code:error.publicCode,message:error.message}};
    // Never expose the SQL or internal row details to an untrusted browser.
    const message=String(error?.message??'');
    if(/UNIQUE constraint failed/i.test(message)) return {data:null,error:{code:'23505',message:'That entry already exists.'}};
    if(/CHECK constraint failed|NOT NULL constraint failed|FOREIGN KEY constraint failed/i.test(message)) return {data:null,error:{code:'23514',message:'The entry is invalid.'}};
    return {data:null,error:{code:'XX000',message:'The content operation failed. Please try again.'}};
  }
}
