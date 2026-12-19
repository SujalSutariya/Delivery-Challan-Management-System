import test from 'node:test';
import assert from 'node:assert/strict';
import {requestJson} from '../client/src/apiRequest.js';
import {apiErrorHandler,readinessHandler} from '../server/src/reliability.js';
const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
test('valid JSON, validation errors, HTML gateway response, retry read, do not retry writes',async()=>{
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async()=>response({user:{id:1}});
  assert.deepEqual(await requestJson('/api/auth/status'),{user:{id:1}});
  globalThis.fetch=async()=>response({error:'Invalid credentials'},401);
  await assert.rejects(requestJson('/api/auth/login',{method:'POST'}),/Invalid credentials/);
  let calls=0;
  globalThis.fetch=async()=>{calls++;return new Response('<html>gateway error</html>',{status:502});};
  await assert.rejects(requestJson('/api/challans',{method:'POST'}),/temporarily unavailable/);
  assert.equal(calls,1);
  calls=0;globalThis.fetch=async()=>++calls===1?new Response('bad gateway',{status:502}):response({ok:true});
  assert.deepEqual(await requestJson('/api/health'),{ok:true});assert.equal(calls,2);
  globalThis.fetch=async()=>new Response('not JSON',{status:200,headers:{'Content-Type':'application/json'}});
  await assert.rejects(requestJson('/api/auth/login',{method:'POST'}),/incomplete response/);
  globalThis.fetch=async()=>{throw new TypeError('fetch failed');};
  await assert.rejects(requestJson('/api/challans',{method:'POST'}),/Connection interrupted/);
  globalThis.fetch=async(_url,opts)=>new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(opts.signal.reason),{once:true}));
  await assert.rejects(requestJson('/api/challans',{method:'POST'},{timeoutMs:10}),/taking too long/);
 }finally{globalThis.fetch=original;}
});
function fakeRes(){return {statusCode:200,status(n){this.statusCode=n;return this;},json(x){this.body=x;return this;}};}
test('missing schema and database errors are generic and return 503',async()=>{
 const res=fakeRes();
 apiErrorHandler({code:'42P01',message:'private database details'},null,res,()=>{});
 assert.equal(res.statusCode,503);assert.doesNotMatch(JSON.stringify(res.body),/private/);
 const db={prepare(){return {get:async()=>({})};}};
 const health=fakeRes();await readinessHandler(db)(null,health);assert.equal(health.statusCode,503);assert.equal(health.body.ok,false);
 const down=fakeRes();await readinessHandler({prepare(){throw Error('secret');}})(null,down);assert.equal(down.statusCode,503);
});
test('healthy schema and active admin report success',async()=>{
 const db={prepare(sql){return {get:async()=>sql.includes('to_regclass')?Object.fromEntries([...sql.matchAll(/ AS (\w+)/g)].map(m=>[m[1],true])):{ready:true}};}};
 const res=fakeRes();await readinessHandler(db)(null,res);assert.equal(res.body.ok,true);
});
test('conflict and malformed JSON receive readable responses',()=>{
 const res=fakeRes();apiErrorHandler({code:'55P03'},null,res,()=>{});assert.equal(res.statusCode,409);
 const bad=fakeRes();apiErrorHandler({type:'entity.parse.failed',message:'secret payload'},null,bad,()=>{});assert.equal(bad.statusCode,400);assert.doesNotMatch(JSON.stringify(bad.body),/secret/);
});
// This package intentionally does not include the live app module in its staging folder.
// Test the invalid rewrite and startup failure response without contacting a database.
test('serverless wrapper rejects invalid routing and catches startup failures',async()=>{
 const {default:handler}=await import('../api/index.js');
 const fake=()=>({headers:{},setHeader(k,v){this.headers[k]=v;},end(body){this.body=JSON.parse(body);this.writableEnded=true;}});
 const bad=fake();await handler({url:'/api/index?spi_route=../secret'},bad);
 assert.equal(bad.statusCode,404);assert.equal(bad.headers['Content-Type'],'application/json; charset=utf-8');
 // Only run the missing-module case while staging, not after copying into a complete project.
 const {existsSync}=await import('node:fs');
 if(!existsSync(new URL('../server/src/app.js',import.meta.url))){
  const failed=fake();await handler({url:'/api/index?spi_route=auth/status'},failed);
  assert.equal(failed.statusCode,503);assert.match(failed.body.error,/temporarily unavailable/);
 }
});
