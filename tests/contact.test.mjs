import test from 'node:test';
import assert from 'node:assert/strict';
import {handleRequest} from '../worker/index.mjs';
const origin = 'https://reo-portfolio.reo7220126.workers.dev';
const env = {SITE_ORIGIN:origin, TURNSTILE_SITE_KEY:'test-public', TURNSTILE_SECRET_KEY:'test-secret', FORMSPREE_ENDPOINT:'https://formspree.io/f/testform', CONTACT_LIMITER:{limit:async()=>({success:true})}};
const payload = {name:'テスト',email:'test@example.com',message:'これは動作確認用の相談内容です。',token:'test-token',consent:true,website:''};
const request = (data=payload, headers={}) => new Request(`${origin}/api/contact`,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(data)});
const validated = {success:true,hostname:new URL(origin).hostname,action:'contact'};

test('unconfigured form stays unavailable without leaking secrets',async()=>{
  const response = await handleRequest(new Request(`${origin}/api/config`),{});
  assert.deepEqual(await response.json(),{contactEnabled:false,siteKey:'',analyticsToken:''});
  assert.equal((await handleRequest(request(),{})).status,403);
  assert.equal((await handleRequest(request(),{SITE_ORIGIN:origin})).status,503);
});
test('rejects foreign origins and invalid inputs before any external request',async()=>{
  const never = () => {throw new Error('unexpected external request');};
  assert.equal((await handleRequest(request(payload,{Origin:'https://evil.example'}),env,never)).status,403);
  for (const data of [null,[],{...payload,email:'x\r\nBcc:evil@example.com'},{...payload,message:'short'},{...payload,consent:false},{...payload,website:'spam'},{...payload,token:''},{...payload,message:'あ'.repeat(9000)}]) {
    assert.equal((await handleRequest(request(data),env,never)).status,400);
  }
});
test('rate limit rejects before Turnstile or email',async()=>{
  assert.equal((await handleRequest(request(),{...env,CONTACT_LIMITER:{limit:async()=>({success:false})}},()=>assert.fail())).status,429);
});
test('invalid, replayed, wrong-host and wrong-action tokens never send email',async()=>{
  for (const result of [{success:false},{...validated,hostname:'other.example'},{...validated,action:'login'}]) {
    let calls = 0;
    const response = await handleRequest(request(),env,async url=>{calls++;assert.match(url,/siteverify$/);return Response.json(result);});
    assert.equal(response.status,400);assert.equal(calls,1);
  }
});
test('only verified valid input reaches configured recipient service',async()=>{
  const calls = [];
  const response = await handleRequest(request(),env,async(url,options)=>{
    calls.push({url,body:JSON.parse(options.body)});
    return Response.json(calls.length===1?validated:{ok:true});
  });
  assert.equal(response.status,200);assert.deepEqual(await response.json(),{ok:true});
  assert.equal(calls[1].url,env.FORMSPREE_ENDPOINT);
  assert.deepEqual(Object.keys(calls[1].body).sort(),['_subject','email','message','name']);
  assert.equal(calls[1].body.email,payload.email);
});
test('upstream errors and non-JSON responses never claim success',async()=>{
  for(const reply of [new Response('error',{status:500}),new Response('ok'),Response.json({ok:false}),Response.json({}, {status:429})]) {
    let calls=0;
    const response=await handleRequest(request(),env,async()=>++calls===1?Response.json(validated):reply);
    assert.equal(response.status,reply.status===429?429:502);
    assert.ok((await response.json()).error);
  }
  assert.equal((await handleRequest(request(),env,async()=>{throw new Error('offline');})).status,502);
});
