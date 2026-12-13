import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../js/dori-admin-auth.js", import.meta.url), "utf8");
const root = new URL("../", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");

function harness({session={user:{id:"admin-user"}},allowed=false,profile={is_admin:true,user_level:10},invokeData={ok:true,message:"인증 이메일을 발송했습니다."}}={}) {
  const calls=[];
  const location={href:"https://rockey-jason.github.io/doldol-site/"};
  let hashObservedDuringSession = "";
  const window={
    location,
    history:{state:null,replaceState(_state,_title,url){location.href=new URL(url,location.href).href;}},
    document:{body:{appendChild(){}},getElementById(){return null;},createElement(){return {style:{},setAttribute(){}};}},
    setTimeout,clearTimeout,dispatchEvent(){}
  };
  const context=vm.createContext({window,URL,CustomEvent:class{},console});
  const client={
    auth:{async getSession(){calls.push("getSession");hashObservedDuringSession=location.href.includes("#")?new URL(location.href).hash:"";return {data:{session},error:null};}},
    async rpc(name){calls.push("rpc:"+name);return {data:allowed,error:null};},
    from(table){return {select(columns){calls.push("select:"+table+":"+columns);return this;},eq(column,value){calls.push("eq:"+column+":"+value);return this;},async maybeSingle(){calls.push("maybeSingle");return {data:profile,error:null};}};},
    functions:{async invoke(name){calls.push("invoke:"+name);return {data:name==="admin-verify-email"?{ok:true,verified:true,message:"이메일 인증 완료"}:invokeData,error:null};}}
  };
  vm.runInContext(source,context,{filename:"dori-admin-auth.js"});
  return {api:window.DoriAdminAuth,client,calls,location,get hashObservedDuringSession(){return hashObservedDuringSession;}};
}

{
 const h=harness({allowed:true});
 assert.equal((await h.api.inspect(h.client)).status,"authorized");
 assert.ok(h.calls.includes("rpc:admin_is_authorized"));
 assert.equal(h.calls.some(x=>x.startsWith("select:users")),false);
}
{
 const h=harness({allowed:false,profile:{is_admin:true,user_level:10}});
 assert.equal((await h.api.inspect(h.client)).status,"verification_required");
}
{
 const h=harness({allowed:false,profile:{is_admin:false,user_level:10}});
 assert.equal((await h.api.inspect(h.client)).status,"not_admin");
}
{
 const h=harness({allowed:false});
 assert.equal((await h.api.requestEmailVerification(h.client)).ok,true);
 assert.ok(h.calls.includes("invoke:admin-request-verification"));
}
{
 const h=harness({allowed:true});
 h.location.href="https://rockey-jason.github.io/doldol-site/?keep=1&admin_verify_token=one-time-token#sensitive";
 const result=await h.api.completeEmailVerification(h.client);
 assert.equal(result.verified,true);
 assert.equal(h.hashObservedDuringSession,"#sensitive","Supabase must be allowed to exchange the callback fragment before it is cleared.");
 assert.ok(h.calls.includes("invoke:admin-verify-email"));
 assert.ok(h.calls.includes("rpc:admin_is_authorized"));
 assert.equal(h.location.href.includes("admin_verify_token"),false);
 assert.equal(h.location.href.includes("#"),false);
}
for(const [path,needle] of [
 ["index.html","dori-admin-auth.js?v=20261213-admin-auth-1"],
 ["login.html","dori-admin-auth.js?v=20261213-admin-auth-1"],
 ["admin-programming-academy.html","dori-admin-auth.js?v=20261213-admin-auth-1"],
 ["dori-bank-admin.html","dori-admin-auth.js?v=20261213-admin-auth-1"]
]) assert.ok(read(path).includes(needle),path+" must load the shared auth helper.");
assert.ok(read("dori-arena/admin-gate.js").includes('supabase.rpc("admin_is_authorized")'));
console.log("DORI ADMIN AUTH VALIDATION PASSED");
