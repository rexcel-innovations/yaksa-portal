// Shared HTTP client for the integration checks. Run only against a disposable local Development stack.
import assert from "node:assert/strict";
import {randomUUID,randomInt} from "node:crypto";
export const base=process.env.YAKSA_TEST_URL;
assert.ok(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(base||"")&&process.env.DEMO_OFFICER_PASSWORD,
  "Set YAKSA_TEST_URL to a local stack and DEMO_OFFICER_PASSWORD");

// One cookie jar per user. Writes fetch an antiforgery token first. The status must match `expected`.
export function client(){
  const jar=new Map();
  return async function call(path,data,expected=200){
    const headers={};
    if(data){
      headers["X-Yaksa-CSRF"]=(await call("csrf")).token;
      headers["Content-Type"]="application/json";
    }
    headers.Cookie=Array.from(jar,([k,v])=>k+"="+v).join("; ");
    let res;
    for(let tries=0;;tries++){
      res=await fetch(base+"/api/v1/member/"+path,{headers,method:data?"POST":"GET",
        body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(10000)});
      // The sign-in limiter allows 40 attempts a minute for the whole server. Wait for the next window.
      if(res.status!==429||expected===429||tries>=15)break;
      await res.body?.cancel();
      await new Promise(resolve=>setTimeout(resolve,5000));
    }
    for(const cookie of res.headers.getSetCookie()){
      const [name,value]=cookie.split(";")[0].split("=");jar.set(name,value);
    }
    const result=await res.json().catch(()=>({}));
    assert.equal(res.status,expected,path+" returned "+res.status+" "+(result.error||""));
    return result;
  };
}
// Resolves to the status of a call that may succeed or be refused.
export const outcome=call=>call.then(()=>200,e=>{
  const m=/ returned (\d+)/.exec(e.message);
  if(!m)throw e;
  return Number(m[1]);
});
export const phone=()=>"0800"+randomInt(1000000,9999999);
export async function create(){
  const c=client(),login=phone();
  await c("register",{login,password:randomUUID()});
  return Object.assign(c,{login});
}
// Seeded demo accounts share the demo password.
export async function demo(login){
  const c=client();
  await c("login",{login,password:process.env.DEMO_OFFICER_PASSWORD});
  return Object.assign(c,{login});
}
export function motion(user,id,action,token,extra={},status=200){
  return user("hub/"+id+"/govern",{action,token,reason:"Example record",...extra},status);
}
