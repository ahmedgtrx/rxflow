const semesters = new Set(['101','102','201','202','301','302','401','402','501','502']);
const progress = { lecture_progress:'lecture_id', assignment_progress:'assignment_id', topic_progress:'topic_id', news_progress:'news_id' };
const profileColumns = ['id','semester','full_name','avatar_url','migrated_at','created_at','updated_at'];
const answerColumns = ['user_id','question_key','semester','set_key','set_name','last_correct','wrong_count','first_wrong_at','last_answered_at','mastered_at'];
const validUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ok = data => ({data,error:null});
function invalid(message, code='22023', status=400) { throw Object.assign(new Error(message), {code,status}); }
function own(value,user) { if(value!==user.id) invalid('Account mismatch','42501',403); }
function string(value,max,name,allowEmpty=false) {
  if(typeof value !== 'string'|| value.length>max || (!allowEmpty&&!value.trim()) || value.includes('\0')) invalid(`Invalid ${name}`);
  return value;
}
function semester(value,allowEmpty=false) { if(!semesters.has(value) && !(allowEmpty&&value==='')) invalid('Unsupported semester'); return value; }
function timestamp(value,nullable=false) {
  if(nullable&&value===null) return null;
  // The sync boundary accepts UTC ISO strings only. Six-digit precision is
  // maintained for historical Postgres values; canonical text sorts correctly.
  if(typeof value!=='string'||!/^[0-9]{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?Z$/.test(value)||!Number.isFinite(Date.parse(value))) invalid('Invalid timestamp');
  return value.replace(/(?:\.(\d{1,6}))?Z$/,(_,fraction='')=>`.${fraction.padEnd(6,'0')}Z`);
}
function columns(value,allowed) {
  if(value==='*') return allowed;
  if(typeof value!=='string') invalid('Missing selection');
  const fields=value.split(',').map(part=>part.trim());
  if(!fields.length||new Set(fields).size!==fields.length||fields.some(c=>!allowed.includes(c))) invalid('Invalid selection');
  return fields;
}
function filtersFor(filters,allowed,user,ownerColumn) {
  if(!Array.isArray(filters)||filters.length>4) invalid('Invalid filters');
  const fields={};
  for(const f of filters) {
    if(!f||f.op!=='eq'||!allowed.includes(f.column)||Object.hasOwn(fields,f.column)) invalid('Invalid filter');
    if(f.column===ownerColumn) own(f.value,user);
    if(f.column==='semester') semester(f.value);
    else string(f.value,1024,f.column);
    fields[f.column]=f.value;
  }
  const other=Object.entries(fields).filter(([key])=>key!==ownerColumn);
  return {fields,sql:`${ownerColumn}=?${other.map(([key])=>` AND ${key}=?`).join('')}`,values:[user.id,...other.map(([,v])=>v)]};
}
function page(request,allowed,defaultOrder) {
  const {order=[],limit=1000,offset=0}=request;
  if(!Number.isSafeInteger(limit)||limit<1||limit>1000||!Number.isSafeInteger(offset)||offset<0||offset>1000000||!Array.isArray(order)||order.length>2) invalid('Invalid pagination');
  if(order.some(o=>!o||!allowed.includes(o.column)||typeof o.ascending!=='boolean')) invalid('Invalid ordering');
  return {sql:` ORDER BY ${order.length?order.map(o=>`${o.column} ${o.ascending?'ASC':'DESC'}`).join(','):defaultOrder} LIMIT ? OFFSET ?`,values:[limit,offset]};
}
function shaped(rows,single) {
  if(!single) return ok(rows);
  if(rows.length===1) return ok(rows[0]);
  if(single==='maybeSingle' && !rows.length) return ok(null);
  return {data:null,error:{code:'PGRST116',message:'Expected a single row'}};
}
function exactKeys(obj,allowed) {
  if(!obj||typeof obj!=='object'||Array.isArray(obj)||Object.keys(obj).some(k=>!allowed.includes(k))) invalid('Unsupported fields');
}

// Each self-service query embeds the authenticated user in SQL, even if the
// request omits the owner filter. Client IDs are assertions, not authority.
export async function handlePersonal(request) {
  const {db,user,table,operation,rpc,args,columns:selection,filters=[],single}=request;
  if(operation==='rpc'&&rpc==='set_my_semester') {
    exactKeys(args,['p_semester']); semester(args.p_semester);
    const row=await db.prepare('UPDATE profiles SET semester=?, updated_at=? WHERE id=? RETURNING id').bind(args.p_semester,timestamp(new Date().toISOString()),user.id).first();
    if(!row) invalid('Profile not found','P0002',404);
    return ok(args.p_semester);
  }
  if(operation==='rpc'&&rpc==='merge_mcq_answer') return ok(await mergeAnswer(db,user,args));
  if(table==='profiles') {
    const where=filtersFor(filters,['id'],user,'id');
    if(operation==='select') {
      const selected=columns(selection,profileColumns);
      const {results}=await db.prepare(`SELECT ${selected.join(',')} FROM profiles WHERE id=?`).bind(user.id).all();
      return shaped(results,single);
    }
    if(operation==='upsert'||operation==='insert') {
      exactKeys(args,['id','full_name','avatar_url']); own(args.id,user);
      for(const field of ['full_name','avatar_url']) if(args[field]!=null) string(args[field],2048,field,true);
      // OAuth creates the profile first. Do not let a stale fallback overwrite
      // imported fields, timestamps, semester or an existing profile.
      await db.prepare('INSERT INTO profiles(id,full_name,avatar_url) VALUES (?,?,?) ON CONFLICT(id) DO NOTHING').bind(user.id,args.full_name??'',args.avatar_url??'').run();
    } else if(operation==='update') {
      exactKeys(args,['migrated_at','full_name','avatar_url']);
      if(where.fields.id!==user.id||!Object.keys(args).length) invalid('Explicit profile ID required');
      const entries=Object.entries(args).map(([key,value])=>[key,key==='migrated_at'?timestamp(value,true):value==null?null:string(value,2048,key,true)]);
      await db.prepare(`UPDATE profiles SET ${entries.map(([key])=>`${key}=?`).join(',')},updated_at=? WHERE id=?`).bind(...entries.map(([,v])=>v),timestamp(new Date().toISOString()),user.id).run();
    } else invalid('Unsupported profile operation','42501',403);
    if(!selection) return ok(null);
    const selected=columns(selection,profileColumns);
    const {results}=await db.prepare(`SELECT ${selected.join(',')} FROM profiles WHERE id=?`).bind(user.id).all();
    return shaped(results,single);
  }
  if(Object.hasOwn(progress,table)) {
    const key=progress[table],allowed=['user_id',key,'semester','completed_at'];
    const where=filtersFor(filters,['user_id',key,'semester'],user,'user_id');
    if(operation==='select') {
      const selected=columns(selection,allowed),paging=page(request,[key],key);
      return shaped((await db.prepare(`SELECT ${selected.join(',')} FROM ${table} WHERE ${where.sql}${paging.sql}`).bind(...where.values,...paging.values).all()).results,single);
    }
    if(operation==='delete') {
      if(!where.fields[key]) invalid('Explicit progress ID required');
      await db.prepare(`DELETE FROM ${table} WHERE ${where.sql}`).bind(...where.values).run();
      return ok(null);
    }
    if(operation==='insert'||operation==='upsert') {
      const rows=Array.isArray(args)?args:[args];
      if(!rows.length||rows.length>5000||selection||filters.length) invalid('Invalid progress write');
      for(const row of rows) {
        exactKeys(row,['user_id',key,'semester']);own(row.user_id,user);string(row[key],1024,key);semester(row.semester);
      }
      // A single SQL statement guarantees all-or-nothing import even for a
      // large legacy browser cache without exceeding D1 bind-variable limits.
      await db.prepare(`INSERT INTO ${table}(user_id,${key},semester) SELECT ?,json_extract(value,'$.${key}'),json_extract(value,'$.semester') FROM json_each(?) WHERE true ON CONFLICT(user_id,${key}) DO NOTHING`).bind(user.id,JSON.stringify(rows)).run();
      return ok(null);
    }
    invalid('Unsupported progress operation','42501',403);
  }
  if(table==='mcq_answers') {
    if(operation!=='select') invalid('Use merge_mcq_answer','42501',403);
    const where=filtersFor(filters,['user_id'],user,'user_id'),selected=columns(selection,answerColumns),paging=page(request,['question_key'],'question_key');
    const {results}=await db.prepare(`SELECT ${selected.join(',')} FROM mcq_answers WHERE ${where.sql}${paging.sql}`).bind(...where.values,...paging.values).all();
    for(const row of results) if('last_correct' in row) row.last_correct=!!row.last_correct;
    return shaped(results,single);
  }
  return null;
}

export async function mergeAnswer(db,user,args) {
  exactKeys(args,['answer','miss_ids']);
  const a=args.answer;
  exactKeys(a,answerColumns); own(a.user_id,user);
  string(a.question_key,1024,'question key'); semester(a.semester,true);
  string(a.set_key,1024,'set key',true); string(a.set_name,1024,'set name',true);
  if(typeof a.last_correct!=='boolean'||!Number.isSafeInteger(a.wrong_count)||a.wrong_count<0||a.wrong_count>2147483647) invalid('Invalid answer state');
  const first=timestamp(a.first_wrong_at,true),last=timestamp(a.last_answered_at),mastered=timestamp(a.mastered_at,true);
  if(!Array.isArray(args.miss_ids)||args.miss_ids.length>5000||args.miss_ids.some(id=>typeof id!=='string'||!validUuid.test(id))) invalid('Invalid miss receipts');
  const misses=[...new Set(args.miss_ids.map(id=>id.toLowerCase()))];
  const batch=crypto.randomUUID();
  const counter='(SELECT count(*) FROM mcq_miss_receipts WHERE user_id=?1 AND merge_batch_id=?11)';
  const incoming = db.prepare(`INSERT INTO mcq_answers (${answerColumns.join(',')})
    VALUES (?1,?2,?3,?4,?5,?6,max(?7,${counter}),?8,?9,?10)
    ON CONFLICT(user_id,question_key) DO UPDATE SET
      semester=CASE WHEN excluded.last_answered_at>=mcq_answers.last_answered_at THEN excluded.semester ELSE mcq_answers.semester END,
      set_key=CASE WHEN excluded.last_answered_at>=mcq_answers.last_answered_at THEN excluded.set_key ELSE mcq_answers.set_key END,
      set_name=CASE WHEN excluded.last_answered_at>=mcq_answers.last_answered_at THEN excluded.set_name ELSE mcq_answers.set_name END,
      last_correct=CASE WHEN excluded.last_answered_at>=mcq_answers.last_answered_at THEN excluded.last_correct ELSE mcq_answers.last_correct END,
      mastered_at=CASE WHEN excluded.last_answered_at>=mcq_answers.last_answered_at THEN excluded.mastered_at ELSE mcq_answers.mastered_at END,
      last_answered_at=max(mcq_answers.last_answered_at,excluded.last_answered_at),
      first_wrong_at=CASE WHEN mcq_answers.first_wrong_at IS NULL THEN excluded.first_wrong_at WHEN excluded.first_wrong_at IS NULL THEN mcq_answers.first_wrong_at ELSE min(mcq_answers.first_wrong_at,excluded.first_wrong_at) END,
      wrong_count=max(mcq_answers.wrong_count+${counter},excluded.wrong_count)
    RETURNING ${answerColumns.join(',')}`).bind(user.id,a.question_key,a.semester,a.set_key,a.set_name,Number(a.last_correct),a.wrong_count,first,last,mastered,batch);
  const [,result]=await db.batch([
    db.prepare('INSERT INTO mcq_miss_receipts(user_id,miss_id,merge_batch_id) SELECT ?,value,? FROM json_each(?) WHERE true ON CONFLICT(user_id,miss_id) DO NOTHING').bind(user.id,batch,JSON.stringify(misses)),
    incoming,
    db.prepare('UPDATE mcq_miss_receipts SET merge_batch_id=NULL WHERE user_id=? AND merge_batch_id=?').bind(user.id,batch)
  ]);
  const saved=result.results[0];
  if(!saved) throw new Error('Missing merged answer');
  saved.last_correct=!!saved.last_correct;
  return saved;
}
