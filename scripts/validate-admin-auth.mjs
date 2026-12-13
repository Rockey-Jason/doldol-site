import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../js/dori-admin-auth.js", import.meta.url), "utf8");
const root = new URL("../", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");

function harness({session={user:{id:"admin-user"}},allowed=false}={}) {
  const calls=[];
  const location={href:"https://rockey-jason.github.io/doldol-site/"};
  let hashObservedDuringSession = "";
  const window={
    location,
    history:{state:null,replaceState(_state,_title,url){location.href=new URL(url,location.href).href;}},
    document:{body:{appendChild(){}},getElementById(){return null;},createElement(){return {style:{},setAttribute(){}};}},
    setTimeout:()=>1,
    clearTimeout(){},
    dispatchEvent(){}
  };
  const context=vm.createContext({window,URL,CustomEvent:class{},console,setTimeout:()=>1,clearTimeout(){}});
  const client={
    auth:{async getSession(){calls.push("getSession");hashObservedDuringSession=location.href.includes("#")?new URL(location.href).hash:"";return {data:{session},error:null};}},
    async rpc(name){calls.push("rpc:"+name);return {data:allowed,error:null};},
    functions:{async invoke(name){calls.push("invoke:"+name);return {data:null,error:new Error("No verification endpoint should be called.")};}}
  };
  vm.runInContext(source,context,{filename:"dori-admin-auth.js"});
  return {api:window.DoriAdminAuth,client,calls,location,get hashObservedDuringSession(){return hashObservedDuringSession;}};
}

{
 const h=harness({allowed:true});
 assert.equal((await h.api.inspect(h.client)).status,"authorized");
 assert.ok(h.calls.includes("rpc:admin_is_authorized"));
 assert.equal(h.calls.some(x=>x.startsWith("invoke:")),false);
}
{
 const h=harness({allowed:false});
 assert.equal((await h.api.inspect(h.client)).status,"not_admin");
 assert.deepEqual(h.calls,["getSession","rpc:admin_is_authorized"]);
}
{
 const h=harness({session:null,allowed:true});
 assert.equal((await h.api.inspect(h.client)).status,"signed_out");
 assert.deepEqual(h.calls,["getSession"],"A signed-out visitor must never reach the authorization RPC.");
}
{
 const h=harness({allowed:true});
 h.location.href="https://rockey-jason.github.io/doldol-site/?keep=1&admin_verify_token=old-token#sensitive";
 const result=await h.api.completeEmailVerification(h.client);
 assert.equal(result.legacyLink,true);
 assert.equal(h.hashObservedDuringSession,"#sensitive","Normal Supabase sign-in fragments must remain until getSession completes.");
 assert.equal(h.calls.includes("invoke:admin-verify-email"),false);
 assert.equal(h.location.href.includes("admin_verify_token"),false);
 assert.equal(h.location.href.includes("#"),false);
 assert.ok(h.location.href.includes("keep=1"),"Unrelated query parameters must be preserved.");
}
assert.equal((await harness().api.inspect(harness().client).catch(()=>({status:"bad"}))).status,"bad");
for(const forbidden of ["verification_required","admin-request-verification","admin-verify-email"]) {
 assert.equal(source.includes(forbidden),false,"The shared admin gate must not depend on "+forbidden+".");
}
for(const path of ["index.html","login.html","admin-programming-academy.html","dori-bank-admin.html"]) {
 assert.ok(read(path).includes("dori-admin-auth.js?v=20261213-admin-auth-2-no-2fa"),path+" must load the updated shared auth helper.");
}
assert.equal(read("index.html").includes("verification_required"),false);
assert.equal(read("js/admin-programming-academy.js").includes("verification_required"),false);
assert.equal(read("js/dori-bank-admin.js").includes("verification_required"),false);
assert.ok(read("dori-arena/admin-gate.js").includes('supabase.rpc("admin_is_authorized")'));
assert.equal(read("dori-arena/admin-gate.js").includes("추가 인증 세션"),false);
assert.ok(read("sw.js").includes('const CACHE_NAME = "doldol-site-pwa-v90-admin-no-second-factor-20261213";'));
console.log("DORI ADMIN AUTH VALIDATION PASSED: admin access no longer depends on a second-factor session.");
