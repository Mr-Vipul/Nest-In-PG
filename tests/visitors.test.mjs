import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {createVisitorHandler} from '../netlify/lib/visitor-handler.mjs';

class MemoryStore{
 value=null;etag=0;
 async getWithMetadata(){return this.value===null?null:{data:structuredClone(this.value),etag:String(this.etag)}}
 async setJSON(key,value,condition){
  if(condition.onlyIfNew&&this.value!==null)return {modified:false};
  if(condition.onlyIfMatch!==undefined&&(this.value===null||condition.onlyIfMatch!==String(this.etag)))return {modified:false};
  this.value=structuredClone(value);this.etag++;return {modified:true,etag:String(this.etag)};
 }
}
const post=(session,extra={})=>new Request('https://nest-example.netlify.app/api/visitors',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://nest-example.netlify.app',...extra},body:JSON.stringify({session})});
const setup=()=>{const store=new MemoryStore();let time=1_000_000_000;const handler=createVisitorHandler({getStore:()=>store,now:()=>time,sleep:async()=>{}});return{store,handler,advance:ms=>time+=ms}};

test('repeat heartbeats count once; a new session increases total',async()=>{
 const {handler}=setup();const id=randomUUID();
 assert.deepEqual(await(await handler(post(id))).json(),{total:1,active:1});
 assert.deepEqual(await(await handler(post(id))).json(),{total:1,active:1});
 assert.deepEqual(await(await handler(post(randomUUID()))).json(),{total:2,active:2});
});
test('concurrent first visits and duplicate heartbeats preserve every unique session',async()=>{
 const {handler,store}=setup();const ids=Array.from({length:8},()=>randomUUID());
 const first=await Promise.all(ids.map(id=>handler(post(id))));
 assert(first.every(r=>r.status===200));assert.equal(store.value.total,8);
 const again=await Promise.all(Array.from({length:8},()=>handler(post(ids[0]))));
 assert(again.every(r=>r.status===200));assert.equal(store.value.total,8);
 assert.equal(Object.keys(store.value.sessions).length,8);
});
test('active sessions expire after two minutes and retention preserves the aggregate',async()=>{
 const {handler,store,advance}=setup();const id=randomUUID();await handler(post(id));
 advance(120_001);assert.deepEqual(await(await handler(post(randomUUID()))).json(),{total:2,active:1});
 advance(86_400_001);assert.deepEqual(await(await handler(post(randomUUID()))).json(),{total:3,active:1});
 assert.equal(Object.keys(store.value.sessions).length,1);
});
test('counter survives a fresh function instance; only hashed identifiers are stored',async()=>{
 const {handler,store}=setup();const id=randomUUID();await handler(post(id));
 const newInstance=createVisitorHandler({getStore:()=>store,now:()=>1_000_000_010,sleep:async()=>{}});
 assert.deepEqual(await(await newInstance(post(id))).json(),{total:1,active:1});
 assert(!JSON.stringify(store.value).includes(id));
 assert(Object.hasOwn(store.value.sessions,createHash('sha256').update(id).digest('hex')));
});
test('bad requests do not access or change storage',async()=>{
 let calls=0;const handler=createVisitorHandler({getStore:()=>{calls++;throw Error()}});
 assert.equal((await handler(new Request('https://nest-example.netlify.app/api/visitors'))).status,405);
 assert.equal((await handler(post(randomUUID(),{Origin:'https://other.example'}))).status,403);
 assert.equal((await handler(post('bad'))).status,400);
 assert.equal((await handler(post(randomUUID(),{'Content-Type':'text/plain'}))).status,415);
 assert.equal((await handler(new Request('https://nest-example.netlify.app/api/visitors',{method:'POST',headers:{'Content-Type':'application/json'},body:'null'}))).status,400);
 assert.equal((await handler(new Request('https://nest-example.netlify.app/api/visitors',{method:'POST',headers:{'Content-Type':'application/json'},body:'x'.repeat(257)}))).status,413);
 assert.equal(calls,0);
});
test('storage outages, corrupt state and exhausted contention return an honest error',async()=>{
 const broken=createVisitorHandler({getStore:()=>{throw Error('offline')}});
 assert.equal((await broken(post(randomUUID()))).status,503);
 const {handler,store}=setup();store.value={version:1,total:'bad',sessions:{}};
 assert.equal((await handler(post(randomUUID()))).status,503);assert.equal(store.value.total,'bad');
 const busy=createVisitorHandler({getStore:()=>({getWithMetadata:async()=>null,setJSON:async()=>({modified:false})}),sleep:async()=>{}});
 const r=await busy(post(randomUUID()));assert.equal(r.status,503);assert.equal(r.headers.get('Retry-After'),'5');
});
