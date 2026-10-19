import {createHash} from 'node:crypto';

const ACTIVE_MS=120_000;
const RETENTION_MS=86_400_000;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const response=(data,status=200,extra={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store',...extra}});

// The aggregate and session heartbeats live in one atomically replaced document.
// ETag preconditions prevent two concurrent visitors from overwriting each other.
export function createVisitorHandler({getStore,now=Date.now,sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))}){
 return async function visitors(request){
  if(request.method!=='POST')return response({error:'Method not allowed'},405,{Allow:'POST'});
  const origin=request.headers.get('origin');
  if(origin&&origin!==new URL(request.url).origin)return response({error:'Invalid origin'},403);
  if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return response({error:'Use application/json'},415);
  if(Number(request.headers.get('content-length')||0)>256)return response({error:'Request too large'},413);
  let session;
  try{
   const body=await request.text();
   if(body.length>256)return response({error:'Request too large'},413);
   ({session}=JSON.parse(body));
  }catch{return response({error:'Invalid JSON'},400)}
  if(typeof session!=='string'||!UUID.test(session))return response({error:'Invalid session'},400);
  const key=createHash('sha256').update(session.toLowerCase()).digest('hex');
  try{
   const store=getStore();
   for(let attempt=0;attempt<10;attempt++){
    const previous=await store.getWithMetadata('counts',{type:'json'});
    const state=previous?previous.data:{version:1,total:0,sessions:{}};
    if(!state||state.version!==1||!Number.isSafeInteger(state.total)||state.total<0||!state.sessions||typeof state.sessions!=='object'||Array.isArray(state.sessions))throw new Error('Invalid stored counter');
    const timestamp=now();
    const sessions=Object.fromEntries(Object.entries(state.sessions).filter(([id,lastSeen])=>/^[a-f0-9]{64}$/.test(id)&&Number.isFinite(lastSeen)&&lastSeen>=timestamp-RETENTION_MS));
    const total=state.total+(Object.hasOwn(sessions,key)?0:1);
    if(!Number.isSafeInteger(total))throw new Error('Counter capacity exceeded');
    sessions[key]=Math.max(sessions[key]??0,timestamp);
    const next={version:1,total,sessions};
    const condition=previous?{onlyIfMatch:previous.etag}:{onlyIfNew:true};
    const {modified}=await store.setJSON('counts',next,condition);
    if(modified)return response({total,active:Object.values(sessions).filter(t=>t>=timestamp-ACTIVE_MS).length});
    await sleep(Math.min(250,5*2**attempt)+Math.floor(Math.random()*20));
   }
   return response({error:'Visitor counter busy; retry shortly'},503,{'Retry-After':'5'});
  }catch{
   return response({error:'Visitor counter temporarily unavailable'},503,{'Retry-After':'30'});
  }
 };
}
