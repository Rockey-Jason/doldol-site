import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const SUPABASE_URL="https://scttowfhygcpdirrekqm.supabase.co";
const SUPABASE_ANON_KEY="sb_publishable_-ZvJjR5oRhWxGge0l-l86g_Nv0ttZLF";
const supabase=createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{
 auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
});
const gate=document.getElementById("dori-arena-admin-gate");
const statusNode=document.getElementById("dori-gate-status");
let checkSequence=0;
function deny(message){
 document.documentElement.classList.remove("dori-arena-authorized");
 gate.hidden=false;
 statusNode.textContent=message;
}
async function verifyAccess(){
 const sequence=++checkSequence;
 deny("로그인 및 관리자 권한을 확인하고 있습니다.");
 try{
  const {data:{session},error:sessionError}=await supabase.auth.getSession();
  if(sessionError)throw sessionError;
  if(!session){deny("로그인이 필요합니다. 돌이사이트에서 관리자 계정으로 로그인해 주세요.");return;}
  const {data:user,error}=await supabase.from("users")
   .select("is_admin,user_level")
   .eq("user_id",session.user.id)
   .maybeSingle();
  if(sequence!==checkSequence)return;
  if(error)throw error;
  if(user?.is_admin!==true||Number(user?.user_level??1)<10){
   deny("관리자 권한이 확인되지 않았습니다. 관리자 계정만 입장할 수 있습니다.");
   return;
  }
  document.documentElement.classList.add("dori-arena-authorized");
  gate.hidden=true;
  window.dispatchEvent(new CustomEvent("dori-arena-admin-authorized"));
 }catch(error){
  console.error("[DORI ARENA] Admin access verification failed:",error);
  deny("권한 확인에 실패했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.");
 }
}
document.getElementById("dori-gate-retry")?.addEventListener("click",verifyAccess);
supabase.auth.onAuthStateChange((event,session)=>{
 if(event==="SIGNED_OUT"||event==="TOKEN_REFRESHED"||event==="SIGNED_IN"){
  queueMicrotask(()=>verifyAccess());
 }
});
verifyAccess();
