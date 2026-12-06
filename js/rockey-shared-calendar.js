(() => {
"use strict";
const SUPABASE_URL="https://scttowfhygcpdirrekqm.supabase.co";
const SUPABASE_KEY="sb_publishable_-ZvJjR5oRhWxGge0l-l86g_Nv0ttZLF";
const TABLES={rooms:"rockey_calendar_rooms",members:"rockey_calendar_members",events:"rockey_calendar_events",proposals:"rockey_calendar_event_proposals",management:"rockey_calendar_management_requests",overrides:"rockey_calendar_event_occurrence_overrides",dayColors:"rockey_calendar_day_colors",dayComments:"rockey_calendar_day_comments",dayMentions:"rockey_calendar_day_comment_mentions",dayReads:"rockey_calendar_day_comment_reads"};
const $=id=>document.getElementById(id);
const state={sb:null,user:null,rooms:[],room:null,members:[],events:[],proposals:[],management:[],deletionActive:[],deletionTrash:[],dayColors:new Map(),overrides:new Map(),memberMap:new Map(),selected:null,month:null,channel:null,editing:null,editingOccurrenceOnly:false,editingOccurrenceDate:null,detail:null,detailOccurrence:null,activeDay:null,dayComments:[],dayReads:[],pendingMentions:[],occurrences:[],selectedRoomUsers:[],searchTimers:{},searchTokens:{},loading:false,dateColorPanelOpen:false,dateColorSelectionActive:false,dateColorSelection:new Set(),dateColorValue:null,dateColorSaving:false,eventMode:"own",eventFormLastCategory:"general",viewMode:"month",filters:{query:"",category:"all",member:"all"},rangeRequestToken:0,proposalRequestToken:0,dayCommentRequestToken:0};
const WEEKDAYS=["일","월","화","수","목","금","토"];
const CATEGORY={general:"일반",meeting:"회의",study:"공부",game:"게임",event:"행사",deadline:"마감",birthday:"생일",memo:"메모"};

const FREQUENCY={none:"일반 일정",daily:"매일",weekly:"매주",monthly:"매달",yearly:"매년",interval_days:"X일마다"};
const pad=n=>String(n).padStart(2,"0");
const KST_PARTS_FORMAT=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
function seoulParts(value){
 const parts=Object.fromEntries(KST_PARTS_FORMAT.formatToParts(value).filter(p=>p.type!=="literal").map(p=>[p.type,Number(p.value)]));
 return {year:parts.year,month:parts.month,day:parts.day,hour:parts.hour,minute:parts.minute,second:parts.second};
}
function seoulDateKey(value){const p=seoulParts(value);return p.year+"-"+pad(p.month)+"-"+pad(p.day);}
function dateKey(d){return d.getUTCFullYear()+"-"+pad(d.getUTCMonth()+1)+"-"+pad(d.getUTCDate());}
function civilDateFromKey(key){
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key||""));
 return m?new Date(Date.UTC(Number(m[1]),Number(m[2])-1,Number(m[3]))):new Date(NaN);
}
function dayStart(d){return civilDateFromKey(dateKey(d));}
function monthStart(d){return new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1));}
function dateDiff(a,b){return Math.round((Date.UTC(a.getUTCFullYear(),a.getUTCMonth(),a.getUTCDate())-Date.UTC(b.getUTCFullYear(),b.getUTCMonth(),b.getUTCDate()))/86400000);}
function seoulWeekday(value){return civilDateFromKey(seoulDateKey(value)).getUTCDay();}
function seoulDateTime(dayKey,time){
 const normalized=/^\d{2}:\d{2}(?::\d{2})?$/.test(String(time||""))?String(time):"09:00";
 return new Date(dayKey+"T"+normalized+(normalized.length===5?":00":"")+"+09:00");
}
function seoulTimeString(value){const p=seoulParts(value);return pad(p.hour)+":"+pad(p.minute);}
function escapeHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
const safeColor=v=>/^#[0-9a-f]{6}$/i.test(String(v||""))?v:"#76B7E8";
const DATE_COLOR_VALUES=["#5B8DEF","#62B98A","#E5BE62","#DD8295","#A18AE0","#52B8C8","#E49A60","#8296AA"];
const isDateColor=v=>DATE_COLOR_VALUES.includes(String(v||"").toUpperCase());
function hexToRgba(hex,alpha){const value=String(hex||"").replace("#","");if(!/^[0-9a-f]{6}$/i.test(value))return "rgba(255,255,255,.08)";const n=parseInt(value,16);return "rgba("+((n>>16)&255)+","+((n>>8)&255)+","+(n&255)+","+alpha+")";}
function formatDate(d,options){return new Intl.DateTimeFormat("ko-KR",{timeZone:"Asia/Seoul",...options}).format(d);}
function formatCalendarDate(d,options){return new Intl.DateTimeFormat("ko-KR",{timeZone:"UTC",...options}).format(d);}
function formatTime(d){return new Intl.DateTimeFormat("ko-KR",{timeZone:"Asia/Seoul",hour:"2-digit",minute:"2-digit",hour12:false}).format(d);}
function localInputValue(d){return seoulDateKey(d)+"T"+seoulTimeString(d);}
function parseInputDate(value){
 const m=/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(String(value||""));
 return m?seoulDateTime(m[1],m[2]):new Date(NaN);
}
state.selected=civilDateFromKey(seoulDateKey(new Date()));
state.month=monthStart(state.selected);
function notice(message,isError=false){const node=$("notice");node.textContent=message;node.className="notice show"+(isError?" error":"");}
function clearNotice(){$("notice").className="notice";$("notice").textContent="";}
function showLoginRequired(){notice("로키 공유 캘린더를 사용하려면 돌이사이트에 로그인해 주세요.",true);$("loginLink").hidden=false;}
function getClient(){
 if(state.sb)return state.sb;
 if(window.doriSupabase?.auth){state.sb=window.doriSupabase;return state.sb;}
 if(!window.supabase?.createClient)throw new Error("Supabase 연결 도구를 불러오지 못했어요.");
 state.sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:"sb-scttowfhygcpdirrekqm-auth-token"}});
 window.doriSupabase=state.sb;return state.sb;
}
function userColor(userId){return state.memberMap.get(userId)?.member_color||"#76B7E8";}
function memberName(userId){return state.memberMap.get(userId)?.display_name||"참여자";}
function userCanManage(e){if(!state.user||!e)return false;if(e.creator_id===state.user.id)return true;return (state.management||[]).some(row=>row.room_id===state.room?.id&&row.requester_id===state.user.id&&row.owner_id===e.creator_id&&row.status==="approved");}
async function loadRooms(preferredId){
 const {data,error}=await state.sb.from(TABLES.rooms).select("id,name,description,owner_id,created_at,updated_at").order("created_at",{ascending:false});
 if(error)throw error;
 state.rooms=data||[];
 renderRoomList();
 if(!state.rooms.length){
  if(state.channel){state.sb.removeChannel(state.channel);state.channel=null;}
  ["eventDialog","detailDialog","dayViewDialog","proposalDialog","managementDialog","deletionManagerDialog","inviteDialog"].forEach(id=>{if($(id).open)$(id).close();});
  state.rangeRequestToken++;state.proposalRequestToken++;state.dayCommentRequestToken++;
  state.room=null;state.events=[];state.members=[];state.proposals=[];state.management=[];state.deletionActive=[];state.deletionTrash=[];state.overrides.clear();state.dayColors.clear();state.memberMap.clear();
  state.activeDay=null;$("workspace").hidden=true;$("emptyState").hidden=false;return;
 }
 $("emptyState").hidden=true;$("workspace").hidden=false;
 const next=state.rooms.find(r=>r.id===preferredId)||state.rooms.find(r=>r.id===state.room?.id)||state.rooms[0];
 await openRoom(next.id);
}
function renderRoomList(){
 const host=$("roomList");host.replaceChildren();
 if(!state.rooms.length){const empty=document.createElement("div");empty.className="empty-state";empty.textContent="아직 참여 중인 캘린더가 없습니다. 새 캘린더를 만들거나 초대를 수락해 보세요.";host.append(empty);}
 state.rooms.forEach(room=>{
  const b=document.createElement("button");b.type="button";b.className="room-card"+(state.room?.id===room.id?" active":"");
  const icon=document.createElement("span");icon.className="room-card-mark";icon.textContent="▦";
  const copy=document.createElement("span");copy.className="room-card-copy";
  const title=document.createElement("strong");title.textContent=room.name;
  const meta=document.createElement("small");meta.textContent=(room.owner_id===state.user.id?"내가 만든 방":"초대받은 방");
  copy.append(title,meta);b.append(icon,copy);b.addEventListener("click",()=>openRoom(room.id));host.append(b);
 });
 const add=document.createElement("button");add.type="button";add.className="room-card room-add";add.textContent="＋ 새 캘린더 만들기";add.addEventListener("click",openCreateRoom);host.append(add);
}
async function recoverUnavailableRoom(roomId){
 if(state.room?.id!==roomId)return;
 if(state.channel){state.sb.removeChannel(state.channel);state.channel=null;}
 ["eventDialog","detailDialog","dayViewDialog","proposalDialog","managementDialog","deletionManagerDialog","inviteDialog"].forEach(id=>{if($(id).open)$(id).close();});
 state.rangeRequestToken++;state.proposalRequestToken++;state.dayCommentRequestToken++;
 state.room=null;state.events=[];state.members=[];state.proposals=[];state.management=[];state.deletionActive=[];state.deletionTrash=[];state.overrides.clear();state.dayColors.clear();state.memberMap.clear();state.activeDay=null;
 try{
  await loadRooms();
  notice("현재 캘린더의 참여 권한이 변경되어 목록을 새로 불러왔어요.",true);
 }catch(error){
  console.error("[ROCKEY Calendar] 참여 권한 갱신 실패:",error);
  notice("캘린더 참여 권한을 확인하지 못했어요. 페이지를 새로고침해 주세요.",true);
 }
}
async function openRoom(roomId){
 const room=state.rooms.find(r=>r.id===roomId);if(!room)return;
 const changingRoom=state.room?.id!==roomId;
 const requestToken=++state.rangeRequestToken,proposalToken=++state.proposalRequestToken;
 if(changingRoom){
  state.dayCommentRequestToken++;
  ["eventDialog","detailDialog","dayViewDialog","proposalDialog","managementDialog","deletionManagerDialog","inviteDialog"].forEach(id=>{if($(id).open)$(id).close();});
  state.activeDay=null;state.pendingMentions=[];
 }
 if(state.channel){state.sb.removeChannel(state.channel);state.channel=null;}
 state.room=room;state.events=[];state.proposals=[];state.management=[];state.deletionActive=[];state.deletionTrash=[];state.overrides.clear();state.members=[];state.dayColors.clear();state.memberMap.clear();state.roomRole="member";
 state.dateColorSelection.clear();state.dateColorSelectionActive=false;state.dateColorPanelOpen=false;
 state.selected=civilDateFromKey(seoulDateKey(new Date()));state.month=monthStart(state.selected);state.viewMode="month";
 $("calendarSurface").replaceChildren();$("agendaList").replaceChildren();$("memberList").replaceChildren();$("memberMini").replaceChildren();
 $("calendarSurface").hidden=true;$("memberLock").hidden=true;$("addEventButton").hidden=true;$("proposeEventButton").hidden=true;$("manageProposalsButton").hidden=true;
 $("roomInviteButton").hidden=true;$("lockedInviteButton").hidden=true;$("leaveRoomButton").hidden=true;$("manageCalendarPermissionsButton").hidden=true;$("deletionManagerButton").hidden=true;
 $("memberCount").textContent="불러오는 중";$("liveState").textContent="연결 중";
 clearNotice();renderRoomList();$("workspace").hidden=false;$("emptyState").hidden=true;
 $("activeRoomName").textContent=room.name;$("activeRoomDescription").textContent=room.description||"초대된 참여자와 일정을 공유합니다.";
 try{
  const range=currentRange(),overrideFrom=civilDateFromKey(dateKey(range.from));overrideFrom.setUTCDate(overrideFrom.getUTCDate()-366);
  const [membersResult,eventsResult,colorsResult,proposalsResult,managementResult,overridesResult]=await Promise.all([
  state.sb.rpc("rockey_calendar_room_members",{p_room_id:room.id}),
  state.sb.rpc("rockey_calendar_events_for_range",{p_room_id:room.id,p_from:dateKey(range.from),p_to_exclusive:dateKey(range.to)}),
  state.sb.from(TABLES.dayColors).select("calendar_date,color").eq("room_id",room.id).gte("calendar_date",dateKey(range.from)).lt("calendar_date",dateKey(range.to)),
  state.sb.from(TABLES.proposals).select("*").eq("room_id",room.id).order("created_at",{ascending:false}).limit(50),
  state.sb.from(TABLES.management).select("*").eq("room_id",room.id).in("status",["pending","approved"]).order("created_at",{ascending:false}).limit(100),
  state.sb.from(TABLES.overrides).select("*").eq("room_id",room.id).gte("occurrence_date",dateKey(overrideFrom)).lt("occurrence_date",dateKey(range.to))
 ]);
  if(state.room?.id!==room.id||requestToken!==state.rangeRequestToken)return;
  if(membersResult.error?.code==="42501"){await recoverUnavailableRoom(room.id);return;}
  if(membersResult.error)throw membersResult.error;if(eventsResult.error)throw eventsResult.error;if(colorsResult.error)throw colorsResult.error;if(proposalsResult.error)throw proposalsResult.error;if(managementResult.error)throw managementResult.error;if(overridesResult.error)throw overridesResult.error;
  state.members=membersResult.data||[];state.members.forEach(m=>state.memberMap.set(m.member_user_id,m));
  state.roomRole=state.members.find(m=>m.member_user_id===state.user.id)?.role||"member";
  state.events=eventsResult.data||[];
  if(proposalToken===state.proposalRequestToken)state.proposals=proposalsResult.data||[];
  state.management=managementResult.data||[];
 state.overrides=new Map((overridesResult.data||[]).map(row=>[row.event_id+"::"+row.occurrence_date,row]));
  state.dayColors=new Map((colorsResult.data||[]).filter(row=>isDateColor(row.color)).map(row=>[row.calendar_date,row.color.toUpperCase()]));
  renderRoomHeader();render();subscribeRoom(room.id);
 }catch(e){
  if(state.room?.id!==room.id||requestToken!==state.rangeRequestToken)return;
  console.error("[ROCKEY Calendar]",e);notice("캘린더 데이터를 불러오지 못했어요. "+(e.message||"잠시 후 다시 시도해 주세요."),true);
 }
}
function renderRoomHeader(){
 const mini=$("memberMini");mini.replaceChildren();
 state.members.slice(0,8).forEach(m=>{const dot=document.createElement("span");dot.className="member-dot";dot.style.background=safeColor(m.member_color);dot.title=m.display_name;mini.append(dot);});
 const label=document.createElement("span");label.className="member-label";label.textContent=state.members.length+"명 참여";mini.append(label);
 $("memberCount").textContent=state.members.length+"명";
 const canManageSomeone=(state.management||[]).some(row=>row.requester_id===state.user.id&&row.status==="approved");
 $("manageCalendarPermissionsButton").hidden=state.members.length<2;$("deletionManagerButton").hidden=state.members.length<2;
 $("roomInviteButton").hidden=state.roomRole!=="owner";$("lockedInviteButton").hidden=state.roomRole!=="owner";
 $("leaveRoomButton").hidden=false;$("leaveRoomButton").textContent=state.roomRole==="owner"?"방 나가기 · 방장":"방 나가기";
 $("memberLock").hidden=state.members.length>=2;$("calendarSurface").hidden=state.members.length<2;
 $("addEventButton").hidden=state.members.length<2;
 $("proposeEventButton").hidden=state.members.length<2;$("manageProposalsButton").hidden=state.members.length<2;
 renderProposalButtonState();renderMembers();renderMemberFilter();
}
function renderMembers(){
 const host=$("memberList");host.replaceChildren();
 state.members.forEach(m=>{
  const row=document.createElement("div");row.className="member-row";row.style.setProperty("--member-color",safeColor(m.member_color));
  const avatar=document.createElement("span");avatar.className="member-avatar";avatar.textContent=(m.display_name||"U").slice(0,1);
  const copy=document.createElement("span");copy.style.minWidth="0";
  const name=document.createElement("span");name.className="member-name";name.textContent=m.display_name+(m.member_user_id===state.user.id?" (나)":"");
  const role=document.createElement("span");role.className="member-role";role.textContent=m.role==="owner"?"방 소유자":"참여자";
  copy.append(name,role);const color=document.createElement("span");color.className="member-color-label";
  row.append(avatar,copy,color);host.append(row);
 });
}
function renderMemberFilter(){
 const select=$("calendarMemberFilter");if(!select)return;
 const current=state.filters.member||"all";select.replaceChildren();
 const all=document.createElement("option");all.value="all";all.textContent="전체 참여자";select.append(all);
 state.members.forEach(member=>{const option=document.createElement("option");option.value=member.member_user_id;option.textContent=member.display_name;select.append(option);});
 select.value=[...select.options].some(option=>option.value===current)?current:"all";state.filters.member=select.value;
}
function currentRange(){
 const selected=dayStart(state.selected);
 if(state.viewMode==="day"){const to=new Date(selected);to.setUTCDate(to.getUTCDate()+1);return {from:selected,to};}
 if(state.viewMode==="week"){const from=new Date(selected);from.setUTCDate(from.getUTCDate()-from.getUTCDay());const to=new Date(from);to.setUTCDate(to.getUTCDate()+7);return {from,to};}
 const first=monthStart(state.month),from=new Date(first);from.setUTCDate(from.getUTCDate()-from.getUTCDay());const to=new Date(from);to.setUTCDate(to.getUTCDate()+42);return {from,to};
}
function occursOn(e,day,baseDay){
 const freq=e.recurrence_frequency||"none",diff=dateDiff(day,baseDay);if(diff<0)return false;
 if(freq==="none")return diff===0;
 const interval=Math.max(1,Number(e.recurrence_interval)||1);
 if(freq==="daily"||freq==="interval_days")return diff%interval===0;
 if(freq==="weekly"){
  const a=new Date(baseDay),b=new Date(day);a.setUTCDate(a.getUTCDate()-a.getUTCDay());b.setUTCDate(b.getUTCDate()-b.getUTCDay());
  const weekDiff=Math.floor(dateDiff(b,a)/7),days=Array.isArray(e.recurrence_weekdays)&&e.recurrence_weekdays.length?e.recurrence_weekdays:[baseDay.getUTCDay()];
  return weekDiff>=0&&weekDiff%interval===0&&days.includes(day.getUTCDay());
 }
 if(freq==="monthly"){
  const diffMonths=(day.getUTCFullYear()-baseDay.getUTCFullYear())*12+(day.getUTCMonth()-baseDay.getUTCMonth());
  const last=new Date(Date.UTC(day.getUTCFullYear(),day.getUTCMonth()+1,0)).getUTCDate();
  const target=Math.min(Number(e.recurrence_month_day)||baseDay.getUTCDate(),last);
  return diffMonths>=0&&diffMonths%interval===0&&day.getUTCDate()===target;
 }
 if(freq==="yearly"){
  const diffYears=day.getUTCFullYear()-baseDay.getUTCFullYear(),month=(Number(e.recurrence_month)||baseDay.getUTCMonth()+1)-1;
  const last=new Date(Date.UTC(day.getUTCFullYear(),month+1,0)).getUTCDate();
  const target=Math.min(Number(e.recurrence_month_day)||baseDay.getUTCDate(),last);
  return diffYears>=0&&diffYears%interval===0&&day.getUTCMonth()===month&&day.getUTCDate()===target;
 }
 return false;
}
function occurrencesBetween(from,to){
 const items=[],rangeStart=seoulDateTime(dateKey(from),"00:00"),rangeEnd=seoulDateTime(dateKey(to),"00:00");
 const push=(event,key,start,end)=>{
  const override=state.overrides.get(event.id+"::"+key);if(override?.is_cancelled)return;
  const actualStart=override?.starts_at?new Date(override.starts_at):start,actualEnd=override?.ends_at?new Date(override.ends_at):end;
  if(actualEnd<=rangeStart||actualStart>=rangeEnd)return;
  items.push({...event,title:override?.title??event.title,notes:override?.notes??event.notes,all_day:override?.all_day??event.all_day,category:override?.category??event.category,
   occurrenceDate:key,occurrenceStart:actualStart,occurrenceEnd:actualEnd,creatorName:state.memberMap.has(event.creator_id)?memberName(event.creator_id):"이전 참여자",
   creatorColor:userColor(event.creator_id),isOccurrenceOverride:!!override});
 };
 state.events.forEach(event=>{
  const baseStart=new Date(event.starts_at),baseEnd=new Date(event.ends_at),baseKey=seoulDateKey(baseStart),baseDay=civilDateFromKey(baseKey);
  const duration=Math.max(60000,baseEnd-baseStart),until=event.recurrence_until?String(event.recurrence_until):null;
  if((event.recurrence_frequency||"none")==="none"){push(event,baseKey,baseStart,baseEnd);return;}
  const scan=new Date(from);scan.setUTCDate(scan.getUTCDate()-Math.min(366,Math.ceil(duration/86400000)));
  for(let cursor=dayStart(scan);cursor<to;cursor.setUTCDate(cursor.getUTCDate()+1)){
   const key=dateKey(cursor);if(key<baseKey||(until&&key>until)||!occursOn(event,cursor,baseDay))continue;
   const start=seoulDateTime(key,seoulTimeString(baseStart));push(event,key,start,new Date(start.getTime()+duration));
  }
 });
 return items.sort((a,b)=>a.occurrenceStart-b.occurrenceStart);
}
function filteredOccurrences(){
 const query=String(state.filters.query||"").trim().toLocaleLowerCase("ko-KR");
 return state.occurrences.filter(event=>(state.filters.category==="all"||event.category===state.filters.category)&&
  (state.filters.member==="all"||event.creator_id===state.filters.member)&&
  (!query||String(event.title||"").toLocaleLowerCase("ko-KR").includes(query)||String(event.notes||"").toLocaleLowerCase("ko-KR").includes(query)));
}
function occurrencesForDay(day){
 const key=dateKey(day),from=seoulDateTime(key,"00:00"),toDate=civilDateFromKey(key);toDate.setUTCDate(toDate.getUTCDate()+1);
 const to=seoulDateTime(dateKey(toDate),"00:00");
 return filteredOccurrences().filter(event=>event.occurrenceStart<to&&event.occurrenceEnd>from);
}
function occurrenceKey(o){return o.id+"::"+o.occurrenceDate;}
function render(){
 if(!state.room)return;
 const range=currentRange();state.occurrences=occurrencesBetween(range.from,range.to);
 if(state.members.length>=2){
  if(state.viewMode==="week")renderWeek(range);else if(state.viewMode==="day")renderCalendarDay();else renderMonth(range);
 }
 renderAgenda();renderPeriodTitle();renderDateColorToolbar();
}
function renderPeriodTitle(){
 const monthName=new Intl.DateTimeFormat("ko-KR",{month:"long",timeZone:"UTC"}).format(state.month);
 if(state.viewMode==="month"){$("periodTitle").textContent=monthName;$("periodCaption").textContent=state.month.getUTCFullYear()+"년 · 월간 보기";}
 else if(state.viewMode==="week"){
  const range=currentRange(),last=new Date(range.to);last.setUTCDate(last.getUTCDate()-1);
  $("periodTitle").textContent=formatCalendarDate(range.from,{month:"short",day:"numeric"})+" – "+formatCalendarDate(last,{month:"short",day:"numeric"});
  $("periodCaption").textContent=state.month.getUTCFullYear()+"년 · 주간 보기";
 }else{$("periodTitle").textContent=formatCalendarDate(state.selected,{month:"long",day:"numeric"});$("periodCaption").textContent=state.month.getUTCFullYear()+"년 · 일간 보기";}
 document.querySelectorAll("[data-view-mode]").forEach(button=>{const active=button.dataset.viewMode===state.viewMode;button.classList.toggle("active",active);button.setAttribute("aria-pressed",String(active));});
}
function renderWeek(range){
 const host=$("calendarSurface");host.classList.remove("single-day-view-host");host.classList.add("week-view-host");host.replaceChildren();
 const grid=document.createElement("div");grid.className="week-grid";const today=seoulDateKey(new Date());
 for(let i=0;i<7;i++){
  const day=new Date(range.from);day.setUTCDate(day.getUTCDate()+i);const key=dateKey(day);
  const col=document.createElement("section");col.className="week-day"+(key===today?" today":"")+(key===dateKey(state.selected)?" selected":"");
  const head=document.createElement("button");head.type="button";head.className="week-day-head";
  const weekday=document.createElement("span");weekday.textContent=WEEKDAYS[day.getUTCDay()];
  const number=document.createElement("strong");number.textContent=day.getUTCDate();head.append(weekday,number);
  head.addEventListener("click",()=>openDayView(day));col.append(head);
  const list=document.createElement("div");list.className="week-day-events";
  const events=occurrencesForDay(day);
  events.forEach(event=>{
   const button=document.createElement("button");button.type="button";button.className="week-event";button.style.setProperty("--event-color",safeColor(event.creatorColor));
   const time=document.createElement("small");time.textContent=event.all_day?"종일":formatTime(event.occurrenceStart);
   const title=document.createElement("span");title.textContent=event.title;button.append(time,title);
   button.addEventListener("click",()=>openDetail(event));list.append(button);
  });
  if(!events.length){const empty=document.createElement("span");empty.className="week-day-empty";empty.textContent="일정 없음";list.append(empty);}
  col.append(list);grid.append(col);
 }
 host.append(grid);
}
function renderCalendarDay(){
 const host=$("calendarSurface");host.classList.remove("week-view-host");host.classList.add("single-day-view-host");host.replaceChildren();
 const day=state.selected,events=occurrencesForDay(day),head=document.createElement("div");head.className="single-day-view-head";
 const title=document.createElement("strong");title.textContent=formatCalendarDate(day,{year:"numeric",month:"long",day:"numeric",weekday:"long"});
 const count=document.createElement("span");count.textContent=events.length+"개 일정";head.append(title,count);host.append(head);
 if(!events.length){const empty=document.createElement("div");empty.className="empty-state";empty.textContent="이 날짜에는 등록된 일정이 없어요.";host.append(empty);return;}
 const list=document.createElement("div");list.className="single-day-events";
 events.forEach(event=>{
  const button=document.createElement("button");button.type="button";button.className="single-day-event";button.style.setProperty("--event-color",safeColor(event.creatorColor));
  const time=document.createElement("span");time.className="single-day-time";time.textContent=event.all_day?"종일":formatTime(event.occurrenceStart)+" – "+formatTime(event.occurrenceEnd);
  const copy=document.createElement("span");copy.className="single-day-copy";const name=document.createElement("strong");name.textContent=event.title;
  const meta=document.createElement("small");meta.textContent=memberName(event.creator_id)+" · "+(CATEGORY[event.category]||"일반");copy.append(name,meta);button.append(time,copy);
  button.addEventListener("click",()=>openDetail(event));list.append(button);
 });
 host.append(list);
}
function renderMonth(range){
 const host=$("calendarSurface");host.classList.remove("week-view-host","single-day-view-host");host.replaceChildren();
 const weekdays=document.createElement("div");weekdays.className="weekday-row";WEEKDAYS.forEach(day=>{const item=document.createElement("span");item.textContent=day;weekdays.append(item);});host.append(weekdays);
 const grid=document.createElement("div");grid.className="month-grid";const today=seoulDateKey(new Date());
 for(let i=0;i<42;i++){
  const d=new Date(range.from);d.setUTCDate(d.getUTCDate()+i);const key=dateKey(d);
  const cell=document.createElement("div");cell.tabIndex=0;cell.setAttribute("role","button");
  cell.className="month-day"+(d.getUTCMonth()!==state.month.getUTCMonth()?" outside":"")+(key===today?" today":"")+(key===dateKey(state.selected)?" selected":"");
  cell.setAttribute("aria-label",formatCalendarDate(d,{year:"numeric",month:"long",day:"numeric"}));
  const color=state.dayColors.get(key);
  if(color&&isDateColor(color)){
   cell.classList.add("has-date-color");
   cell.style.setProperty("--date-tint",hexToRgba(color,.19));
   cell.style.setProperty("--date-color-line",hexToRgba(color,.68));
   cell.style.setProperty("--date-color-mark",color);
  }
  if(state.dateColorSelectionActive){
   cell.classList.add("date-color-pick");
   if(state.dateColorSelection.has(key))cell.classList.add("date-color-picked");
  }
  const num=document.createElement("span");num.className="day-number";num.textContent=d.getUTCDate();cell.append(num);
  const dayEvents=occurrencesForDay(d);
  const list=document.createElement("div");list.className="day-events";
  dayEvents.slice(0,3).forEach(o=>{
   const chip=document.createElement("button");chip.type="button";chip.className="event-chip";chip.style.setProperty("--event-color",safeColor(o.creatorColor));
   const title=document.createElement("span");title.className="chip-title";title.textContent=o.title;
   chip.append(title);chip.title=o.title+" · 눌러서 그날의 전체 일정 보기";
   chip.setAttribute("aria-label",formatCalendarDate(d,{year:"numeric",month:"long",day:"numeric"})+"의 전체 일정 보기: "+o.title);
   chip.addEventListener("click",event=>{event.stopPropagation();openDayView(d);});
   list.append(chip);
  });
  if(dayEvents.length>3){const more=document.createElement("span");more.className="more-events";more.textContent="+"+(dayEvents.length-3)+"개 더";list.append(more);}
  cell.append(list);
  cell.addEventListener("click",()=>{
   if(state.dateColorSelectionActive){toggleDateColorDate(key);return;}
   openDayView(d);
  });
  cell.addEventListener("keydown",event=>{
   if(event.target!==cell||(event.key!=="Enter"&&event.key!==" "))return;
   event.preventDefault();
   if(state.dateColorSelectionActive){toggleDateColorDate(key);return;}
   openDayView(d);
  });
  grid.append(cell);
 }
 host.append(grid);
}
function toggleDateColorDate(key){
 if(!state.dateColorSelectionActive)return;
 if(state.dateColorSelection.has(key))state.dateColorSelection.delete(key);
 else state.dateColorSelection.add(key);
 render();
}
function renderDateColorToolbar(){
 const toolbar=$("dateColorToolbar");if(!toolbar)return;
 const colorAvailable=state.viewMode==="month";
 $("openDateColorPanel").hidden=!colorAvailable;toolbar.hidden=!state.dateColorPanelOpen||!colorAvailable;
 $("dateColorSelectionStatus").textContent=state.dateColorSelectionActive
  ? state.dateColorSelection.size+"개 날짜를 선택했어요. 원하는 날짜 칸을 눌러 추가하거나 해제하세요."
  : state.dateColorValue
   ? "색상을 선택했어요. '색상 정하기 시작'을 누른 다음 날짜를 골라 주세요."
   : "먼저 날짜 색상을 고른 뒤 선택을 시작하세요. 저장하면 이 캘린더 참여자 모두에게 보여요.";
 $("dateColorSwatches").querySelectorAll("[data-date-color]").forEach(button=>{
  const selected=button.dataset.dateColor===String(state.dateColorValue||"");
  button.setAttribute("aria-pressed",String(selected));
 });
 $("startDateColorSelection").hidden=state.dateColorSelectionActive;
 $("startDateColorSelection").disabled=!state.dateColorValue||state.dateColorSaving;
 $("finishDateColorSelection").hidden=!state.dateColorSelectionActive;
 $("finishDateColorSelection").disabled=!state.dateColorSelection.size||state.dateColorSaving;
 $("cancelDateColorSelection").hidden=!state.dateColorSelectionActive;
 $("openDateColorPanel").textContent=state.dateColorSelectionActive?"날짜 선택 중":"날짜 색상 표시";
 $("openDateColorPanel").setAttribute("aria-expanded",String(state.dateColorPanelOpen));
}
function toggleDateColorPanel(){
 if(state.dateColorSelectionActive){state.dateColorPanelOpen=true;renderDateColorToolbar();return;}
 state.dateColorPanelOpen=!state.dateColorPanelOpen;renderDateColorToolbar();
}
function chooseDateColor(value){
 if(value!=="clear"&&!isDateColor(value))return;
 state.dateColorValue=value;renderDateColorToolbar();
}
function beginDateColorSelection(){
 if(!state.dateColorValue)return;
 state.dateColorSelection.clear();state.dateColorSelectionActive=true;state.dateColorPanelOpen=true;
 renderDateColorToolbar();render();
}
function cancelDateColorSelection(){
 state.dateColorSelection.clear();state.dateColorSelectionActive=false;state.dateColorSaving=false;
 renderDateColorToolbar();render();
}
async function finishDateColorSelection(){
 if(!state.room||!state.user||!state.dateColorSelectionActive||!state.dateColorSelection.size||state.dateColorSaving)return;
 const dates=Array.from(state.dateColorSelection).sort();const chosen=state.dateColorValue;
 state.dateColorSaving=true;renderDateColorToolbar();
 try{
  if(chosen==="clear"){
   const {error}=await state.sb.from(TABLES.dayColors).delete().eq("room_id",state.room.id).in("calendar_date",dates);
   if(error)throw error;
   dates.forEach(key=>state.dayColors.delete(key));
  }else{
   const rows=dates.map(calendar_date=>({room_id:state.room.id,calendar_date,color:chosen,updated_by:state.user.id}));
   const {error}=await state.sb.from(TABLES.dayColors).upsert(rows,{onConflict:"room_id,calendar_date"});
   if(error)throw error;
   dates.forEach(key=>state.dayColors.set(key,chosen));
  }
  state.dateColorSelection.clear();state.dateColorSelectionActive=false;
  notice(chosen==="clear"?dates.length+"개 날짜의 색상 표시를 지웠어요.":dates.length+"개 날짜의 색상을 참여자들과 공유했어요.");
  render();
 }catch(error){
  console.error("[ROCKEY Calendar] 날짜 색상 저장 실패:",error);
  notice("날짜 색상을 저장하지 못했어요. "+(error.message||"잠시 후 다시 시도해 주세요."),true);
 }finally{
  state.dateColorSaving=false;renderDateColorToolbar();
 }
}
function renderAgenda(){
 const host=$("agendaList");host.replaceChildren();
 $("selectedDateLabel").textContent=formatCalendarDate(state.selected,{year:"numeric",month:"long",day:"numeric",weekday:"long"});
 const rows=occurrencesForDay(state.selected);
 if(!rows.length){const empty=document.createElement("div");empty.className="empty-state";empty.textContent="이 날짜에는 아직 등록된 일정이 없어요.";host.append(empty);return;}
 const groups=new Map();rows.forEach(event=>{if(!groups.has(event.creator_id))groups.set(event.creator_id,[]);groups.get(event.creator_id).push(event);});
 groups.forEach((items,userId)=>{
  const group=document.createElement("section");group.className="agenda-group";
  const head=document.createElement("div");head.className="agenda-owner";const dot=document.createElement("span");dot.className="agenda-color";dot.style.background=userColor(userId);
  const name=document.createElement("span");name.textContent=state.memberMap.has(userId)?memberName(userId)+(userId===state.user.id?" (나)":""):"이전 참여자";head.append(dot,name);group.append(head);
  items.forEach(event=>{
   const button=document.createElement("button");button.type="button";button.className="agenda-event";
   const time=document.createElement("span");time.className="agenda-time";time.textContent=event.all_day?"종일":formatTime(event.occurrenceStart)+"–"+formatTime(event.occurrenceEnd);
   const copy=document.createElement("span");copy.className="agenda-copy";const title=document.createElement("strong");title.textContent=event.title;
   const notes=document.createElement("small");notes.textContent=(CATEGORY[event.category]||"일반")+(event.notes?" · "+event.notes.slice(0,95):"");
   copy.append(title,notes);button.append(time,copy);button.addEventListener("click",()=>openDetail(event));group.append(button);
  });
  host.append(group);
 });
}
async function changePeriod(delta){
 const current=dayStart(state.selected);let next;
 if(state.viewMode==="day"){next=new Date(current);next.setUTCDate(next.getUTCDate()+delta);}
 else if(state.viewMode==="week"){next=new Date(current);next.setUTCDate(next.getUTCDate()+7*delta);}
 else{
  const target=new Date(Date.UTC(current.getUTCFullYear(),current.getUTCMonth()+delta,1));
  const last=new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0)).getUTCDate();
  next=new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth(),Math.min(current.getUTCDate(),last)));
 }
 state.selected=dayStart(next);state.month=monthStart(state.selected);
 await loadRoomData().catch(error=>notice("기간 데이터를 불러오지 못했어요. "+(error.message||""),true));
}
function wireCalendarSwipe(){
 const surface=$("calendarSurface");
 if(!surface)return;
 // 세로 스크롤은 그대로 두고 가로 제스처만 달력 월 이동으로 사용합니다.
 surface.style.touchAction="pan-y";
 let start=null,suppressClick=false,resetTimer=null;
 surface.addEventListener("pointerdown",event=>{
  if(event.button!==undefined&&event.button!==0)return;
  if(event.isPrimary===false)return;
  start={pointerId:event.pointerId,x:event.clientX,y:event.clientY};
 },{passive:true});
 window.addEventListener("pointerup",event=>{
  if(!start||start.pointerId!==event.pointerId)return;
  const dx=event.clientX-start.x,dy=event.clientY-start.y;
  start=null;
  if(state.viewMode!=="month")return;
  if(Math.abs(dx)<52||Math.abs(dx)<Math.abs(dy)*1.25)return;
  // 스와이프 직후 발생하는 합성 click이 날짜/일정 상세를 열지 않도록 차단합니다.
  suppressClick=true;
  if(resetTimer)clearTimeout(resetTimer);
  resetTimer=setTimeout(()=>{suppressClick=false;resetTimer=null;},450);
  void changePeriod(dx<0?1:-1);
 });
 window.addEventListener("pointercancel",event=>{
  if(start&&start.pointerId===event.pointerId)start=null;
 });
 surface.addEventListener("click",event=>{
  if(!suppressClick)return;
  suppressClick=false;
  if(resetTimer)clearTimeout(resetTimer);
  resetTimer=null;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
 },true);
}
async function setCalendarView(mode){
 if(!["month","week","day"].includes(mode)||state.viewMode===mode)return;
 if(state.dateColorSelectionActive)cancelDateColorSelection();
 state.viewMode=mode;if(mode==="month")state.month=monthStart(state.selected);
 await loadRoomData().catch(error=>notice("보기 데이터를 불러오지 못했어요. "+(error.message||""),true));
}
function applyCalendarFilters(){
 state.filters.query=$("calendarSearch").value.trim();
 state.filters.category=$("calendarCategoryFilter").value;
 state.filters.member=$("calendarMemberFilter").value;
 render();
}
function openCreateRoom(){
 state.selectedRoomUsers=[];$("roomForm").reset();$("roomSearchResults").replaceChildren();renderSelectedRoomUsers();$("roomDialog").showModal();$("roomName").focus();
}
function renderSelectedRoomUsers(){
 const host=$("roomSelectedUsers");host.replaceChildren();
 state.selectedRoomUsers.forEach(user=>{const pill=document.createElement("span");pill.className="user-pill";const label=document.createElement("span");label.textContent=user.display_name;const remove=document.createElement("button");remove.type="button";remove.textContent="×";remove.setAttribute("aria-label",user.display_name+" 선택 해제");remove.addEventListener("click",()=>{state.selectedRoomUsers=state.selectedRoomUsers.filter(x=>x.found_user_id!==user.found_user_id);renderSelectedRoomUsers();});pill.append(label,remove);host.append(pill);});
}
function scheduleSearch(inputId,resultsId,mode){
 const input=$(inputId);const key=mode;
 clearTimeout(state.searchTimers[key]);const query=input.value.trim();const token=(state.searchTokens[key]||0)+1;state.searchTokens[key]=token;
 if(query.length<2){$(resultsId).replaceChildren();return;}
 state.searchTimers[key]=setTimeout(async()=>{
  try{
   const {data,error}=await state.sb.rpc("rockey_calendar_search_users",{p_query:query});if(error)throw error;
   if(state.searchTokens[key]!==token)return;
   const host=$(resultsId);host.replaceChildren();
   const found=(data||[]).filter(u=>mode!=="create"||!state.selectedRoomUsers.some(x=>x.found_user_id===u.found_user_id));
   if(!found.length){const p=document.createElement("div");p.className="field-hint";p.textContent="검색 결과가 없거나 이미 선택한 사용자입니다.";host.append(p);return;}
   found.forEach(user=>{
    const b=document.createElement("button");b.type="button";b.className="search-result";
    if(user.profile_image){const img=document.createElement("img");img.src=user.profile_image;img.alt="";img.referrerPolicy="no-referrer";b.append(img);}else{const avatar=document.createElement("span");avatar.className="user-avatar";avatar.textContent=(user.display_name||"U").slice(0,1);b.append(avatar);}
    const copy=document.createElement("span");const strong=document.createElement("strong");strong.textContent=user.display_name;const small=document.createElement("small");small.textContent="돌이사이트 사용자";copy.append(strong,small);b.append(copy);
    b.addEventListener("click",()=>{if(mode==="create"){state.selectedRoomUsers.push(user);renderSelectedRoomUsers();input.value="";host.replaceChildren();}else void sendRoomInvite(user);});
    host.append(b);
   });
  }catch(e){console.error(e);$(resultsId).textContent="사용자를 검색하지 못했어요. 다시 시도해 주세요.";}
 },240);
}
async function sendRoomInvite(user){
 if(!state.room||state.roomRole!=="owner")return;
 try{
  const {error}=await state.sb.rpc("rockey_calendar_invite_user",{p_room_id:state.room.id,p_target_user_id:user.found_user_id});if(error)throw error;
  $("inviteUserSearch").value="";$("inviteSearchResults").replaceChildren();notice(user.display_name+"님에게 초대를 보냈어요. 상대방에게 사이트 알림이 전달됩니다.");
 }catch(e){notice(e.message||"초대하지 못했어요.",true);}
}
async function leaveRoom(){
 if(!state.room)return;
 const roomId=state.room.id,roomName=state.room.name,isOwner=state.roomRole==="owner",others=state.members.length-1;
 const promptText=isOwner
  ?(others>0
    ?'"'+roomName+'" 방에서 나갈까요? 가장 먼저 참여한 다른 구성원에게 방장 권한을 넘긴 뒤 나갑니다.'
    :'"'+roomName+'" 방에서 나가면 혼자 남은 방과 모든 일정이 함께 삭제됩니다. 계속할까요?')
  :'"'+roomName+'" 방에서 나갈까요? 나간 뒤에는 이 캘린더의 일정과 댓글을 볼 수 없습니다.';
 if(!confirm(promptText))return;
 try{
  const {error}=await state.sb.rpc("rockey_calendar_leave_room",{p_room_id:roomId});if(error)throw error;
  if(state.channel)state.sb.removeChannel(state.channel);state.channel=null;
  state.room=null;state.proposals=[];state.events=[];state.members=[];state.memberMap.clear();
  await loadRooms();
  if(state.room)notice('"'+roomName+'" 캘린더에서 나왔어요.');
  else $("emptyState").querySelector("strong").textContent='"'+roomName+'" 캘린더에서 나왔어요.';
 }catch(e){notice(e.message||"캘린더에서 나가지 못했어요.",true);}
}
async function createRoom(ev){
 ev.preventDefault();const name=$("roomName").value.trim(),description=$("roomDescription").value.trim();if(name.length<2)return;
 const btn=$("createRoomSubmit");if(btn.disabled)return;btn.disabled=true;
 let roomId=null,sent=0;const failed=[];
 try{
  const {data,error}=await state.sb.rpc("rockey_calendar_create_room",{p_name:name,p_description:description});if(error)throw error;
  roomId=data;
  for(const user of [...state.selectedRoomUsers]){
   try{
    const res=await state.sb.rpc("rockey_calendar_invite_user",{p_room_id:roomId,p_target_user_id:user.found_user_id});
    if(res.error)failed.push(user.display_name);else sent++;
   }catch(inviteError){console.error("[ROCKEY Calendar] 방 생성 후 초대 실패:",inviteError);failed.push(user.display_name);}
  }
  $("roomDialog").close();state.selectedRoomUsers=[];renderSelectedRoomUsers();
  try{await loadRooms(roomId);}catch(refreshError){
   console.error("[ROCKEY Calendar] 생성한 방 화면 반영 실패:",refreshError);
   notice("캘린더는 생성됐지만 화면을 새로 불러오지 못했어요. 새로고침하면 확인할 수 있어요.",true);return;
  }
  if(failed.length)notice("캘린더를 만들었어요. 다만 다음 사용자에게는 초대하지 못했어요: "+failed.join(", "),true);
  else notice("공유 캘린더를 만들었어요."+(sent?" "+sent+"명에게 초대를 보냈습니다.":" 초대할 사용자를 추가해 주세요."));
 }catch(e){
  console.error("[ROCKEY Calendar] 캘린더 생성 실패:",e);
  if(roomId){
   $("roomDialog").close();
   try{await loadRooms(roomId);notice("캘린더 생성은 완료됐어요. 일부 후속 작업을 확인해 주세요.",true);}
   catch(refreshError){notice("캘린더 생성은 완료됐지만 화면에 반영하지 못했어요. 새로고침해 주세요.",true);}
  }else notice(e.message||"캘린더를 만들지 못했어요.",true);
 }finally{btn.disabled=false;}
}
function openInviteDialog(){if(state.roomRole!=="owner")return;$("inviteUserSearch").value="";$("inviteSearchResults").replaceChildren();$("inviteDialog").showModal();$("inviteUserSearch").focus();}
function openNewAtHour(day,hour){
 if(state.members.length<2)return;state.selected=dayStart(day);openEventEditor(null,seoulDateTime(dateKey(state.selected),pad(hour)+":00"));
}
function fillEventTargetUsers(selectedId,mode="proposal"){
 const select=$("eventTargetUser");select.replaceChildren();
 const permitted=(state.management||[]).filter(row=>row.requester_id===state.user.id&&row.status==="approved").map(row=>row.owner_id);
 if(mode==="delegated"){
  const own=document.createElement("option");own.value=state.user.id;own.textContent="내 일정";select.append(own);
 }
 const targets=state.members.filter(member=>
  member.member_user_id!==state.user.id&&
  (mode==="proposal"||(mode==="direct"||mode==="delegated")&&permitted.includes(member.member_user_id))
 );
 targets.forEach(member=>{const option=document.createElement("option");option.value=member.member_user_id;option.textContent=member.display_name+"님의 일정";select.append(option);});
 if(selectedId&&[...select.options].some(option=>option.value===selectedId))select.value=selectedId;
}

function setEventScheduleTypeUI(){
 const recurring=!state.editingOccurrenceOnly&&$("eventScheduleType").value==="recurring";
 const locked=!!state.editing&&!userCanManage(state.editing);
 $("eventScheduleModeField").hidden=state.editingOccurrenceOnly;$("eventScheduleType").disabled=locked||state.editingOccurrenceOnly;
 $("singleScheduleFields").hidden=recurring;$("recurringScheduleFields").hidden=!recurring;
 $("eventStart").disabled=recurring||locked;$("eventEnd").disabled=recurring||locked;$("singleAllDay").disabled=recurring||locked;
 $("recurrenceStart").disabled=!recurring||locked;$("recurrenceEnd").disabled=!recurring||locked;$("recurrenceAllDay").disabled=!recurring||locked;
 $("eventStart").required=!recurring;$("eventEnd").required=!recurring;$("recurrenceStart").required=recurring;$("recurrenceEnd").required=recurring;
 $("recurrenceFrequency").disabled=!recurring||locked;$("recurrenceInterval").disabled=!recurring||locked;$("recurrenceUntil").disabled=!recurring||locked;
 $("recurrenceMonthDay").disabled=!recurring||locked;$("recurrenceMonth").disabled=!recurring||locked;$("recurrenceYearDay").disabled=!recurring||locked;
 document.querySelectorAll("#weekdayOptions input").forEach(box=>box.disabled=!recurring||locked);setRecurrenceUI();
}
function setEventTargetSelectionUI(){
 const field=$("eventTargetField"),mode=field.dataset.mode||"";
 const delegatedPicker=mode==="delegated",forcedOther=mode==="proposal"||mode==="direct";
 const target=$("eventTargetUser").value;
 const isOther=forcedOther||(delegatedPicker&&!!target&&target!==state.user.id);
 $("eventColorPreviewField").hidden=isOther;
 $("eventReminderField").hidden=isOther||state.editingOccurrenceOnly;
 $("eventTargetLabel").textContent=delegatedPicker?"일정을 추가할 사람":"일정을 등록할 사람";
 $("eventTargetHint").textContent=delegatedPicker
  ?(isOther?"선택한 사람의 일정으로 바로 추가됩니다.":"내 일정을 선택했어요. 목록에서 의존하기가 승인된 사람을 선택할 수도 있어요.")
  :mode==="proposal"?"상대방이 승인해야 그 사람의 일정으로 등록됩니다."
  :"승인된 의존하기 권한으로 선택한 사람의 일정에 바로 등록됩니다.";
 if(delegatedPicker&&!state.editing){
  $("eventDialogTitle").textContent=isOther?"새 일정 추가 · "+memberName(target)+"님 일정":"새 일정 추가";
 }
}
function openEventEditor(event=null,atDate=null,mode="own",occurrenceOnly=false){
 if(state.members.length<2){notice("두 명 이상이 참여해야 일정을 등록할 수 있어요.",true);return;}
 state.editing=event||null;state.eventMode=mode==="proposal"?"proposal":mode==="direct"?"direct":"own";state.editingOccurrenceOnly=!!occurrenceOnly;state.editingOccurrenceDate=occurrenceOnly?event?.occurrenceDate||null:null;$("eventForm").reset();
 const isProposal=state.eventMode==="proposal",isDirectAddition=state.eventMode==="direct",isOtherUserMode=isProposal||isDirectAddition,isRecurring=!occurrenceOnly&&!!event&&(event.recurrence_frequency||"none")!=="none";
 const hasApprovedDelegates=!event&&!occurrenceOnly&&!isOtherUserMode&&(state.management||[]).some(row=>row.requester_id===state.user.id&&row.status==="approved");
 const targetMode=isProposal?"proposal":isDirectAddition?"direct":hasApprovedDelegates?"delegated":"none";
 const now=new Date(),today=seoulDateKey(now),selectedKey=dateKey(state.selected);let hour=9,minute=0;
 if(selectedKey===today){const parts=seoulParts(now);hour=parts.hour;minute=Math.ceil(parts.minute/15)*15;if(minute>=60){hour++;minute=0;}if(hour>=23){hour=9;minute=0;}}
 const defaultStart=seoulDateTime(selectedKey,pad(hour)+":"+pad(minute));
 const start=event?new Date(occurrenceOnly?event.occurrenceStart:event.starts_at):(atDate||defaultStart);
 const end=event?new Date(occurrenceOnly?event.occurrenceEnd:event.ends_at):new Date(start.getTime()+3600000);
 $("eventDialogTitle").textContent=occurrenceOnly?"반복 일정 · 이번 날짜만 수정":(event?"일정 수정":(isProposal?"다른 사람 일정 제안":isDirectAddition?"다른 사람 일정 추가":"새 일정 추가"));
 $("eventStart").value=localInputValue(start);$("eventEnd").value=localInputValue(end);$("recurrenceStart").value=localInputValue(start);$("recurrenceEnd").value=localInputValue(end);
 $("eventTitle").value=event?.title||"";$("eventNotes").value=event?.notes||"";$("eventCategory").value=event?.category||"general";
 $("singleAllDay").checked=!!event?.all_day;$("recurrenceAllDay").checked=!!event?.all_day;$("eventScheduleType").value=isRecurring?"recurring":"single";
 $("recurrenceFrequency").value=isRecurring?event.recurrence_frequency:"daily";$("recurrenceInterval").value=event?.recurrence_interval||1;$("recurrenceUntil").value=event?.recurrence_until||"";
 const parts=seoulParts(start),day=event?.recurrence_month_day||parts.day;$("recurrenceMonthDay").value=String(day);$("recurrenceYearDay").value=String(day);$("recurrenceMonth").value=String(event?.recurrence_month||parts.month);
 document.querySelectorAll("#weekdayOptions input").forEach(box=>{const days=event?.recurrence_weekdays?.length?event.recurrence_weekdays:[seoulWeekday(start)];box.checked=days.includes(Number(box.value));});
 fillEventTargetUsers(targetMode==="delegated"?state.user.id:null,targetMode);
 const showTarget=isOtherUserMode||hasApprovedDelegates;
 $("eventTargetField").hidden=!showTarget;$("eventTargetField").dataset.mode=targetMode;
 $("eventTargetUser").disabled=!showTarget;$("eventTargetUser").required=isOtherUserMode;
 setEventTargetSelectionUI();
 $("eventReminderField").hidden=isOtherUserMode||occurrenceOnly;
 $("eventReminder").value=String(event?.reminder_minutes_before||0);
 $("eventColorPreview").textContent=memberName(state.user.id)+"님의 일정 색상";$("eventColorPreview").style.borderColor=safeColor(userColor(state.user.id));$("eventColorPreview").style.borderLeft="4px solid "+safeColor(userColor(state.user.id));
 $("deleteEventButton").hidden=!event||isOtherUserMode||occurrenceOnly||!userCanManage(event);const locked=!!event&&!userCanManage(event);["eventTitle","eventNotes","eventCategory"].forEach(id=>$(id).disabled=locked);
 $("saveEventButton").textContent=isProposal?"승인 요청 보내기":isDirectAddition?"위임받은 일정에 추가":(occurrenceOnly?"이 날짜만 저장":"저장하기");
 if(isDirectAddition&&!$("eventTargetUser").options.length){notice("먼저 해당 참여자에게 일정 관리 권한을 승인받아야 해요.",true);return;}
 setEventScheduleTypeUI();$("eventDialog").showModal();
}

function setRecurrenceUI(){
 const f=$("recurrenceFrequency").value;
 $("weekdayOptions").hidden=f!=="weekly";$("recurrenceIntervalOptions").hidden=f!=="interval_days";
 $("recurrenceMonthOptions").hidden=f!=="monthly";$("recurrenceYearOptions").hidden=f!=="yearly";
 $("recurrenceUntilOptions").hidden=false;
 const summary={daily:"매일 같은 시간에 반복됩니다.",weekly:"선택한 요일마다 반복됩니다.",monthly:"매달 지정한 날짜에 반복됩니다.",yearly:"매년 지정한 월과 날짜에 반복됩니다.",interval_days:"입력한 일수 간격으로 반복됩니다."};
 $("recurrenceSummary").textContent=summary[f]||"반복 방식을 선택해 주세요.";
}
function buildRecurrencePayload(){
 if(state.editingOccurrenceOnly||$("eventScheduleType").value!=="recurring")return {recurrence_frequency:"none",recurrence_interval:1,recurrence_weekdays:[],recurrence_month_day:null,recurrence_month:null,recurrence_until:null};
 const frequency=$("recurrenceFrequency").value,start=parseInputDate($("recurrenceStart").value);let weekdays=[],monthDay=null,month=null,interval=1;
 if(frequency==="weekly"){weekdays=[...document.querySelectorAll("#weekdayOptions input:checked")].map(input=>Number(input.value));if(!weekdays.length)weekdays=[seoulWeekday(start)];}
 if(frequency==="monthly")monthDay=Number($("recurrenceMonthDay").value);
 if(frequency==="yearly"){month=Number($("recurrenceMonth").value);monthDay=Number($("recurrenceYearDay").value);}
 if(frequency==="interval_days")interval=Math.max(1,Math.min(365,Number($("recurrenceInterval").value)||1));
 return {recurrence_frequency:frequency,recurrence_interval:interval,recurrence_weekdays:weekdays,recurrence_month_day:monthDay,recurrence_month:month,recurrence_until:$("recurrenceUntil").value||null};
}
async function saveEvent(event){
 event.preventDefault();if(!state.room||state.members.length<2)return;
 const proposal=state.eventMode==="proposal",directAddition=state.eventMode==="direct",occurrenceOnly=state.editingOccurrenceOnly,selectedTarget=$("eventTargetField").hidden?state.user.id:$("eventTargetUser").value,delegatedAddition=!proposal&&!directAddition&&!occurrenceOnly&&!state.editing&&$("eventTargetField").dataset.mode==="delegated"&&selectedTarget!==state.user.id,otherUserMode=proposal||directAddition||delegatedAddition;
 const title=$("eventTitle").value.trim(),category=$("eventCategory").value,recurring=!occurrenceOnly&&$("eventScheduleType").value==="recurring";
 const start=parseInputDate(recurring?$("recurrenceStart").value:$("eventStart").value),end=parseInputDate(recurring?$("recurrenceEnd").value:$("eventEnd").value);
 const allDay=$(recurring?"recurrenceAllDay":"singleAllDay").checked;
 if(!title||!Number.isFinite(start.getTime())||!Number.isFinite(end.getTime())||end<=start){notice("제목과 시작·종료 날짜 및 시간을 확인해 주세요.",true);return;}
 const recurrence=buildRecurrencePayload();
 if(recurring&&recurrence.recurrence_until&&recurrence.recurrence_until<seoulDateKey(start)){notice("반복 종료일은 첫 일정 날짜보다 빠를 수 없어요.",true);return;}
 const notes=$("eventNotes").value.trim(),reminder=Number($("eventReminder").value)||0,eventId=state.editing?.id||null,editing=!!state.editing;
 if(otherUserMode&&!selectedTarget){notice("일정을 등록할 참여자를 선택해 주세요.",true);return;}
 const button=$("saveEventButton");button.disabled=true;let persisted=false,successMessage="";
 try{
  if(proposal){
   const target=$("eventTargetUser").value;
   const {error}=await state.sb.rpc("rockey_calendar_propose_event",{p_room_id:state.room.id,p_target_user_id:target,p_title:title,p_notes:notes,p_starts_at:start.toISOString(),p_ends_at:end.toISOString(),p_all_day:allDay,p_category:category,p_recurrence_frequency:recurrence.recurrence_frequency,p_recurrence_interval:recurrence.recurrence_interval,p_recurrence_weekdays:recurrence.recurrence_weekdays,p_recurrence_month_day:recurrence.recurrence_month_day,p_recurrence_month:recurrence.recurrence_month,p_recurrence_until:recurrence.recurrence_until});
   if(error)throw error;persisted=true;successMessage=memberName(target)+"님에게 일정 등록 승인을 요청했어요.";$("eventDialog").close();await loadProposals();
  }else if(directAddition||delegatedAddition){
   const target=selectedTarget;
   const {error}=await state.sb.rpc("rockey_calendar_add_event_for_member",{p_room_id:state.room.id,p_target_user_id:target,p_title:title,p_notes:notes,p_starts_at:start.toISOString(),p_ends_at:end.toISOString(),p_all_day:allDay,p_category:category,p_recurrence_frequency:recurrence.recurrence_frequency,p_recurrence_interval:recurrence.recurrence_interval,p_recurrence_weekdays:recurrence.recurrence_weekdays,p_recurrence_month_day:recurrence.recurrence_month_day,p_recurrence_month:recurrence.recurrence_month,p_recurrence_until:recurrence.recurrence_until});
   if(error)throw error;persisted=true;successMessage=memberName(target)+"님의 일정에 바로 추가했어요.";$("eventDialog").close();state.selected=civilDateFromKey(seoulDateKey(start));state.month=monthStart(state.selected);await loadRoomData();
  }else if(occurrenceOnly){
   const row={room_id:state.room.id,event_id:eventId,occurrence_date:state.editingOccurrenceDate,is_cancelled:false,title,notes,starts_at:start.toISOString(),ends_at:end.toISOString(),all_day:allDay,category,created_by:state.user.id,updated_by:state.user.id};
   const {error}=await state.sb.from(TABLES.overrides).upsert(row,{onConflict:"event_id,occurrence_date"});if(error)throw error;
   persisted=true;successMessage="선택한 날짜의 일정만 수정했어요.";$("eventDialog").close();state.selected=civilDateFromKey(seoulDateKey(start));state.month=monthStart(state.selected);await loadRoomData();
  }else{
   const payload={room_id:state.room.id,creator_id:state.editing?.creator_id||state.user.id,title,notes,starts_at:start.toISOString(),ends_at:end.toISOString(),all_day:allDay,category,reminder_minutes_before:reminder,...recurrence};
   const result=state.editing?await state.sb.from(TABLES.events).update(payload).eq("id",eventId).eq("room_id",state.room.id).select().single():await state.sb.from(TABLES.events).insert(payload).select().single();
   if(result.error)throw result.error;persisted=true;successMessage=editing?"일정 내용을 수정했어요.":"일정을 공유 캘린더에 추가했어요.";
   $("eventDialog").close();state.selected=civilDateFromKey(seoulDateKey(start));state.month=monthStart(state.selected);await loadRoomData();
  }
  notice(successMessage);
 }catch(error){
  console.error("[ROCKEY Calendar] 일정 저장 실패:",error);
  if(persisted){$("eventDialog").close();notice(successMessage+" 다만 최신 화면을 새로고침하지 못했어요. 페이지를 새로고침해 주세요.",true);}
  else notice("일정을 저장하지 못했어요. "+(error.message||"권한과 네트워크를 확인해 주세요."),true);
 }finally{
  button.disabled=false;
  if(persisted){state.editing=null;state.editingOccurrenceOnly=false;state.editingOccurrenceDate=null;state.eventMode="own";}
 }
}
async function softDeleteCalendarEvents(eventIds){
 if(!state.room||!Array.isArray(eventIds)||!eventIds.length)throw new Error("삭제할 일정을 선택해 주세요.");
 const {data,error}=await state.sb.rpc("rockey_calendar_soft_delete_events",{
  p_room_id:state.room.id,p_event_ids:eventIds
 });
 if(error)throw error;
 const count=Number(data);
 if(count!==eventIds.length)throw new Error("선택한 일정을 모두 휴지통으로 이동하지 못했어요.");
 return count;
}
async function deleteEvent(){
 const event=state.editing;
 if(!event||!state.room||!userCanManage(event)||state.eventMode==="proposal")return;
 const recurring=(event.recurrence_frequency||"none")!=="none";
 const message=recurring
  ?"‘"+event.title+"’은 반복 일정입니다.\n삭제하면 반복 규칙과 모든 반복 날짜가 휴지통으로 이동합니다. 휴지통에서 복구할 수 있어요.\n반복 전체를 삭제할까요?"
  :"‘"+event.title+"’ 일정을 휴지통으로 이동할까요? 휴지통에서 복구할 수 있어요.";
 if(!window.confirm(message))return;
 const button=$("deleteEventButton");button.disabled=true;
 try{
  await softDeleteCalendarEvents([event.id]);
  $("eventDialog").close();state.editing=null;state.eventMode="own";
  await loadRoomData();
  if($("deletionManagerDialog").open)await loadDeletionManager();
  notice(recurring?"반복 일정 전체를 휴지통으로 이동했어요.":"일정을 휴지통으로 이동했어요.");
 }catch(error){
  console.error("[ROCKEY Calendar] 일정 휴지통 이동 실패:",error);
  notice("일정을 휴지통으로 이동하지 못했어요. "+(error.message||"권한과 네트워크를 확인해 주세요."),true);
 }finally{button.disabled=false;}
}
async function deleteDetailEvent(){
 const occurrence=state.detailOccurrence;
 if(!occurrence||!state.room||!userCanManage(occurrence))return;
 const event=state.events.find(item=>item.id===occurrence.id);
 if(!event){notice("삭제할 일정을 찾을 수 없어요. 새로고침 후 다시 시도해 주세요.",true);return;}
 const recurring=(event.recurrence_frequency||"none")!=="none";
 const ownerName=memberName(event.creator_id);
 const message=recurring
  ?"‘"+event.title+"’은 "+ownerName+"님의 반복 일정입니다.\n전체 반복 일정이 휴지통으로 이동합니다. 이번 날짜만 제외하려면 ‘이번 날짜만 취소’를 사용하세요.\n전체 반복을 휴지통으로 이동할까요?"
  :"‘"+event.title+"’은 "+ownerName+"님의 일정입니다.\n이 일정을 휴지통으로 이동할까요?";
 if(!window.confirm(message))return;
 const button=$("deleteDetailEventButton");button.disabled=true;
 try{
  await softDeleteCalendarEvents([event.id]);
  $("detailDialog").close();state.detail=null;state.detailOccurrence=null;
  await loadRoomData();
  if($("deletionManagerDialog").open)await loadDeletionManager();
  notice(recurring?"반복 일정 전체를 휴지통으로 이동했어요.":"일정을 휴지통으로 이동했어요.");
 }catch(error){
  console.error("[ROCKEY Calendar] 상세 화면 일정 휴지통 이동 실패:",error);
  notice("일정을 휴지통으로 이동하지 못했어요. "+(error.message||"권한과 네트워크를 확인해 주세요."),true);
 }finally{button.disabled=false;}
}
async function skipEventOccurrence(){
 const event=state.detailOccurrence;if(!event||!state.room||!userCanManage(event)||(event.recurrence_frequency||"none")==="none")return;
 const dateLabel=formatCalendarDate(civilDateFromKey(event.occurrenceDate),{year:"numeric",month:"long",day:"numeric"});
 if(!window.confirm("‘"+event.title+"’의 "+dateLabel+" 일정만 취소할까요? 다른 반복 날짜는 그대로 유지됩니다."))return;
 const payload={room_id:state.room.id,event_id:event.id,occurrence_date:event.occurrenceDate,is_cancelled:true,title:null,notes:null,starts_at:null,ends_at:null,all_day:null,category:null,created_by:state.user.id,updated_by:state.user.id};
 const button=$("skipOccurrenceButton");button.disabled=true;
 try{const {error}=await state.sb.from(TABLES.overrides).upsert(payload,{onConflict:"event_id,occurrence_date"});if(error)throw error;$("detailDialog").close();await loadRoomData();notice(dateLabel+" 반복 일정만 취소했어요.");}
 catch(error){console.error("[ROCKEY Calendar] 반복 일정 예외 저장 실패:",error);notice("이번 날짜를 취소하지 못했어요. "+(error.message||"권한과 네트워크를 확인해 주세요."),true);}
 finally{button.disabled=false;}
}
function deletionEventSummary(event){
 const start=new Date(event.starts_at),end=new Date(event.ends_at);
 const when=formatDate(start,{year:"numeric",month:"long",day:"numeric",weekday:"short"})+" · "+(event.all_day?"종일":formatTime(start)+"–"+formatTime(end));
 return when+(event.recurrence_frequency&&event.recurrence_frequency!=="none"?" · 반복 일정":"");
}
function updateBulkDeleteCount(){
 const selected=$("deletableEventList").querySelectorAll(".bulk-delete-checkbox:checked").length;
 $("bulkDeleteSelectionCount").textContent=selected>100?"선택 "+selected+"개 · 한 번에 최대 100개":"선택 "+selected+"개";
 $("deleteSelectedEventsButton").disabled=selected===0||selected>100;
}
function renderDeletionManager(){
 const activeHost=$("deletableEventList"),trashHost=$("trashEventList");
 activeHost.replaceChildren();trashHost.replaceChildren();
 const active=state.deletionActive||[],trash=state.deletionTrash||[];
 if(!active.length){
  const empty=document.createElement("div");empty.className="empty-state";empty.textContent="현재 내가 삭제할 수 있는 일정이 없습니다.";activeHost.append(empty);
 }
 active.forEach(event=>{
  const card=document.createElement("label");card.className="proposal-card bulk-event-card";
  const top=document.createElement("div");top.className="proposal-card-top";
  const checkbox=document.createElement("input");checkbox.type="checkbox";checkbox.className="bulk-delete-checkbox";checkbox.value=event.id;checkbox.setAttribute("aria-label",event.title+" 선택");
  checkbox.addEventListener("change",updateBulkDeleteCount);
  const title=document.createElement("strong");title.className="proposal-card-title";title.textContent=event.title;
  top.append(checkbox,title);card.append(top);
  const meta=document.createElement("div");meta.className="proposal-card-meta";meta.textContent=memberName(event.creator_id)+" · "+deletionEventSummary(event);card.append(meta);
  activeHost.append(card);
 });
 if(!trash.length){
  const empty=document.createElement("div");empty.className="empty-state";empty.textContent="휴지통이 비어 있어요.";trashHost.append(empty);
 }
 trash.forEach(event=>{
  const card=document.createElement("article");card.className="proposal-card";
  const top=document.createElement("div");top.className="proposal-card-top";
  const title=document.createElement("strong");title.className="proposal-card-title";title.textContent=event.title;
  const badge=document.createElement("span");badge.className="proposal-status";badge.textContent="휴지통";top.append(title,badge);
  const meta=document.createElement("div");meta.className="proposal-card-meta";
  const deletedAt=event.deleted_at?formatDate(new Date(event.deleted_at),{year:"numeric",month:"long",day:"numeric",hour:"2-digit",minute:"2-digit"}):"";
  meta.textContent=memberName(event.creator_id)+" · "+deletionEventSummary(event)+" · 삭제 "+deletedAt+(event.deleted_by?" · 삭제한 사람 "+memberName(event.deleted_by):"");
  const restore=managementAction("복구","primary",button=>void restoreCalendarEvent(event,button));
  const actions=document.createElement("div");actions.className="proposal-actions";actions.append(restore);
  card.append(top,meta,actions);trashHost.append(card);
 });
 $("bulkDeleteSelectAll").checked=false;
 updateBulkDeleteCount();
}
async function loadDeletionManager(){
 if(!state.room)return;
 const roomId=state.room.id;
 const [activeResult,trashResult]=await Promise.all([
  state.sb.from(TABLES.events).select("*").eq("room_id",roomId).is("deleted_at",null).order("starts_at",{ascending:true}).limit(500),
  state.sb.from(TABLES.events).select("*").eq("room_id",roomId).not("deleted_at","is",null).order("deleted_at",{ascending:false}).limit(100)
 ]);
 if(activeResult.error)throw activeResult.error;if(trashResult.error)throw trashResult.error;
 if(state.room?.id!==roomId)return;
 state.deletionActive=(activeResult.data||[]).filter(userCanManage);
 state.deletionTrash=(trashResult.data||[]).filter(userCanManage);
 renderDeletionManager();
}
async function openDeletionManager(){
 if(!state.room||state.members.length<2)return;
 $("deletionManagerDialog").showModal();
 try{await loadDeletionManager();}
 catch(error){notice("일정 삭제·복구 목록을 불러오지 못했어요. "+(error.message||""),true);}
}
async function deleteSelectedEvents(){
 const ids=[...$("deletableEventList").querySelectorAll(".bulk-delete-checkbox:checked")].map(input=>input.value);
 if(!ids.length)return;
 if(ids.length>100){notice("한 번에 최대 100개까지 삭제할 수 있어요.",true);return;}
 const selected=(state.deletionActive||[]).filter(event=>ids.includes(event.id));
 const names=selected.map(event=>"• "+event.title+" ("+memberName(event.creator_id)+")");
 const message="다음 "+selected.length+"개 일정을 휴지통으로 이동할까요?\n"+names.join("\n")+"\n반복 일정은 반복 규칙 전체가 함께 이동하며, 휴지통에서 복구할 수 있어요.";
 if(!window.confirm(message))return;
 const button=$("deleteSelectedEventsButton");button.disabled=true;
 try{
  await softDeleteCalendarEvents(ids);
  await loadRoomData();await loadDeletionManager();
  notice(selected.length+"개 일정을 휴지통으로 이동했어요.");
 }catch(error){notice("일괄 삭제를 완료하지 못했어요. "+(error.message||""),true);}
 finally{button.disabled=false;}
}
async function restoreCalendarEvent(event,button){
 if(!state.room||!userCanManage(event))return;
 const message="‘"+event.title+"’ ("+memberName(event.creator_id)+"님의 일정)을 복구할까요?\n복구하면 공유 캘린더에 다시 표시됩니다.";
 if(!window.confirm(message))return;
 button.disabled=true;
 try{
  const {error}=await state.sb.rpc("rockey_calendar_restore_event",{p_room_id:state.room.id,p_event_id:event.id});
  if(error)throw error;
  await loadRoomData();await loadDeletionManager();
  notice("‘"+event.title+"’ 일정을 복구했어요.");
 }catch(error){notice("일정을 복구하지 못했어요. "+(error.message||"권한과 네트워크를 확인해 주세요."),true);}
 finally{button.disabled=false;}
}
async function loadManagement(){
 if(!state.room)return;
 const roomId=state.room.id;
 const {data,error}=await state.sb.from(TABLES.management).select("*").eq("room_id",roomId).in("status",["pending","approved"]).order("created_at",{ascending:false}).limit(100);
 if(error)throw error;
 if(state.room?.id!==roomId)return;
 state.management=data||[];renderRoomHeader();
 if($("managementDialog").open)renderManagementDialog();
 if($("deletionManagerDialog").open)void loadDeletionManager().catch(error=>notice("삭제·복구 권한을 새로고침하지 못했어요. "+(error.message||""),true));
}
function managementCard(host,titleText,detailText,statusText,actions=[]){
 const card=document.createElement("article");card.className="proposal-card";
 const top=document.createElement("div");top.className="proposal-card-top";
 const title=document.createElement("strong");title.className="proposal-card-title";title.textContent=titleText;
 const status=document.createElement("span");status.className="proposal-status "+(statusText==="승인됨"?"accepted":statusText==="승인 대기"?"pending":"");status.textContent=statusText;
 top.append(title,status);card.append(top);
 if(detailText){const detail=document.createElement("div");detail.className="proposal-card-meta";detail.textContent=detailText;card.append(detail);}
 if(actions.length){const row=document.createElement("div");row.className="proposal-actions";actions.forEach(action=>row.append(action));card.append(row);}
 host.append(card);
}
function managementAction(label,style,handler){
 const button=document.createElement("button");button.type="button";button.className=style;button.textContent=label;
 button.addEventListener("click",()=>handler(button));return button;
}
function renderManagementDialog(){
 if(!state.user||!state.room)return;
 const rows=state.management||[],me=state.user.id;
 const granted=rows.filter(row=>row.requester_id===me&&row.status==="approved");
 const managers=rows.filter(row=>row.owner_id===me&&row.status==="approved");
 const incoming=rows.filter(row=>row.owner_id===me&&row.status==="pending");
 const outgoing=rows.filter(row=>row.requester_id===me&&row.status==="pending");
 const lists=[
  ["managementGrantedList",granted,"아직 내가 관리할 수 있도록 승인된 일정이 없습니다."],
  ["managementManagersList",managers,"내 일정을 관리하도록 승인한 사람이 없습니다."],
  ["managementIncomingList",incoming,"받은 권한 요청이 없습니다."],
  ["managementOutgoingList",outgoing,"보낸 권한 요청이 없습니다."]
 ];
 lists.forEach(([id,data,empty])=>{
  const host=$(id);host.replaceChildren();
  if(!data.length){const p=document.createElement("div");p.className="empty-state";p.textContent=empty;host.append(p);}
 });
 granted.forEach(row=>{
  const action=managementAction("의존하기 취소","ghost",button=>void changeManagementRequest("relinquish",row,button));
  managementCard($("managementGrantedList"),memberName(row.owner_id),"이 사람의 일정 추가 · 수정 · 삭제 가능","승인됨",[action]);
 });
 managers.forEach(row=>{
  const action=managementAction("관리 권한 취소","ghost",button=>void changeManagementRequest("revoke",row,button));
  managementCard($("managementManagersList"),memberName(row.requester_id),"내 일정을 대신 관리할 수 있음","승인됨",[action]);
 });
 incoming.forEach(row=>{
  const accept=managementAction("수락","primary",button=>void changeManagementRequest("respond-yes",row,button));
  const decline=managementAction("거절","ghost",button=>void changeManagementRequest("respond-no",row,button));
  managementCard($("managementIncomingList"),memberName(row.requester_id),"내 일정 관리 권한을 요청했어요.","승인 대기",[accept,decline]);
 });
 outgoing.forEach(row=>{
  const cancel=managementAction("요청 취소","ghost",button=>void changeManagementRequest("cancel",row,button));
  managementCard($("managementOutgoingList"),memberName(row.owner_id),"상대방의 승인을 기다리고 있어요.","승인 대기",[cancel]);
 });
 const candidates=$("managementCandidatesList");candidates.replaceChildren();
 let count=0;
 state.members.filter(member=>member.member_user_id!==me).forEach(member=>{
  const active=rows.find(row=>row.requester_id===me&&row.owner_id===member.member_user_id&&["pending","approved"].includes(row.status));
  if(active){managementCard(candidates,member.display_name,"",active.status==="approved"?"이미 승인됨":"요청 대기 중",[]);return;}
  count++;
  const request=managementAction("권한 요청","primary",button=>void requestCalendarManagement(member.member_user_id,button));
  managementCard(candidates,member.display_name,"이 사람에게 일정 관리 권한을 요청합니다.","요청 가능",[request]);
 });
 if(!count){const p=document.createElement("div");p.className="empty-state";p.textContent="새로 요청할 수 있는 참여자가 없습니다.";candidates.append(p);}
}
async function openManagementDialog(){
 if(!state.room||state.members.length<2)return;
 $("managementDialog").showModal();
 try{await loadManagement();renderManagementDialog();}
 catch(error){notice("일정 의존하기 정보를 불러오지 못했어요. "+(error.message||""),true);}
}
async function requestCalendarManagement(targetId,button){
 const roomId=state.room?.id;if(!roomId||!targetId)return;
 button.disabled=true;
 try{
  const {error}=await state.sb.rpc("rockey_calendar_request_management",{p_room_id:roomId,p_owner_user_id:targetId});
  if(error)throw error;
  await loadManagement();notice(memberName(targetId)+"님에게 일정 관리 권한을 요청했어요.");
 }catch(error){notice(error.message||"권한 요청을 보내지 못했어요.",true);}
 finally{button.disabled=false;}
}
async function changeManagementRequest(action,row,button){
 button.disabled=true;
 try{
  let result;
  if(action==="respond-yes"||action==="respond-no"){
   result=await state.sb.rpc("rockey_calendar_respond_management_request",{p_request_id:row.id,p_approve:action==="respond-yes"});
  }else if(action==="cancel"){
   result=await state.sb.rpc("rockey_calendar_cancel_management_request",{p_request_id:row.id});
  }else if(action==="revoke"){
   if(!window.confirm(memberName(row.requester_id)+"님의 내 일정 관리 권한을 취소할까요?"))return;
   result=await state.sb.rpc("rockey_calendar_revoke_management",{p_request_id:row.id});
  }else{
   if(!window.confirm(memberName(row.owner_id)+"님의 일정을 관리하는 권한을 취소할까요?"))return;
   result=await state.sb.rpc("rockey_calendar_relinquish_management",{p_request_id:row.id});
  }
  if(result.error)throw result.error;
  await loadManagement();
  const messages={"respond-yes":"일정 관리 요청을 수락했어요.","respond-no":"일정 관리 요청을 거절했어요.","cancel":"보낸 권한 요청을 취소했어요."};
  notice(messages[action]||"일정 의존하기 권한을 취소했어요.");
 }catch(error){notice(error.message||"권한을 변경하지 못했어요.",true);}
 finally{button.disabled=false;}
}
function renderProposalButtonState(){
 const n=(state.proposals||[]).filter(p=>p.target_user_id===state.user?.id&&p.status==="pending").length;
 $("manageProposalsButton").textContent=n?"일정 제안 관리 · "+n:"일정 제안 관리";
}
async function loadProposals(){
 if(!state.room)return;
 const roomId=state.room.id,token=++state.proposalRequestToken;
 const {data,error}=await state.sb.from(TABLES.proposals).select("*").eq("room_id",roomId).order("created_at",{ascending:false}).limit(50);
 if(error)throw error;
 if(state.room?.id!==roomId||token!==state.proposalRequestToken)return;
 state.proposals=data||[];renderProposalButtonState();if($("proposalDialog").open)renderProposals();
}
function renderProposals(){
 const host=$("proposalList");host.replaceChildren();const rows=state.proposals||[];
 if(!rows.length){const e=document.createElement("div");e.className="empty-state";e.innerHTML="<strong>아직 일정 제안이 없어요.</strong>다른 참여자가 등록을 요청한 일정이 여기에 표시됩니다.";host.append(e);return;}
 rows.forEach(p=>{
  const card=document.createElement("article");card.className="proposal-card";const top=document.createElement("div");top.className="proposal-card-top";
  const title=document.createElement("strong");title.className="proposal-card-title";title.textContent=p.title;const status=document.createElement("span");status.className="proposal-status "+p.status;status.textContent=({pending:"승인 대기",accepted:"승인 완료",declined:"거절됨",cancelled:"요청 취소"})[p.status]||p.status;top.append(title,status);
  const people=document.createElement("div");people.className="proposal-card-meta";people.textContent=memberName(p.proposer_id)+"님이 "+memberName(p.target_user_id)+"님에게 제안";
  const when=document.createElement("div");when.className="proposal-card-when";const start=new Date(p.starts_at),end=new Date(p.ends_at);when.textContent=(CATEGORY[p.category]||"일반")+" · "+formatDate(start,{year:"numeric",month:"long",day:"numeric",weekday:"short"})+" · "+(p.all_day?"종일":formatTime(start)+"–"+formatTime(end))+(p.recurrence_frequency!=="none"?" · "+recurrenceDescription(p):"");
  const notes=document.createElement("p");notes.className="proposal-card-notes";notes.textContent=p.notes||"추가 설명이 없습니다.";card.append(top,people,when,notes);
  if(p.status==="pending"&&p.target_user_id===state.user.id){
   const actions=document.createElement("div");actions.className="proposal-actions";
   const yes=document.createElement("button");yes.type="button";yes.className="primary";yes.textContent="승인하고 내 일정에 등록";
   const no=document.createElement("button");no.type="button";no.className="ghost";no.textContent="거절";
   yes.addEventListener("click",()=>respondToProposal(p,true,yes));no.addEventListener("click",()=>respondToProposal(p,false,no));
   actions.append(yes,no);card.append(actions);
  }else if(p.status==="pending"&&p.proposer_id===state.user.id){
   const waiting=document.createElement("div");waiting.className="proposal-waiting";waiting.textContent="상대방의 허락을 기다리고 있어요.";
   const cancelButton=document.createElement("button");cancelButton.type="button";cancelButton.className="ghost";cancelButton.textContent="제안 취소";
   cancelButton.addEventListener("click",()=>cancelEventProposal(p,cancelButton));
   const actions=document.createElement("div");actions.className="proposal-actions";actions.append(cancelButton);card.append(waiting,actions);
  }
  host.append(card);
 });
}
async function cancelEventProposal(proposal,button){
 if(!window.confirm("‘"+proposal.title+"’ 일정 제안을 취소할까요? 상대방에게도 취소 알림이 전달됩니다."))return;
 button.disabled=true;
 try{const {error}=await state.sb.rpc("rockey_calendar_cancel_event_proposal",{p_proposal_id:proposal.id});if(error)throw error;await loadProposals();notice("일정 제안을 취소했어요.");}
 catch(error){console.error("[ROCKEY Calendar] 일정 제안 취소 실패:",error);notice("일정 제안을 취소하지 못했어요. "+(error.message||"다시 시도해 주세요."),true);}
 finally{button.disabled=false;}
}
async function openProposalInbox(){
 if(!state.room||state.members.length<2)return;$("proposalDialog").showModal();
 try{await loadProposals();}catch(e){notice(e.message||"일정 제안을 불러오지 못했어요.",true);}
}
async function respondToProposal(p,accept,button){
 const msg=accept?p.title+" 일정을 내 일정으로 등록할까요? 승인하면 공유 캘린더에 바로 추가됩니다.":p.title+" 일정 제안을 거절할까요?";
 if(!confirm(msg))return;button.disabled=true;
 try{const {error}=await state.sb.rpc("rockey_calendar_respond_event_proposal",{p_proposal_id:p.id,p_accept:accept});if(error)throw error;
  await Promise.all([loadProposals(),loadRoomData()]);notice(accept?"일정 제안을 승인하고 내 일정에 등록했어요.":"일정 제안을 거절했어요.");
 }catch(e){notice(e.message||"일정 제안을 처리하지 못했어요.",true);}finally{button.disabled=false;}
}
function recurrenceDescription(event){
 const frequency=event.recurrence_frequency||"none",base=seoulParts(new Date(event.starts_at));
 if(frequency==="none")return "반복 없음";
 if(frequency==="daily")return "매일 반복";
 if(frequency==="weekly")return "매주 "+(event.recurrence_weekdays||[]).map(day=>WEEKDAYS[day]).join("·")+"요일";
 if(frequency==="monthly")return "매달 "+(event.recurrence_month_day||base.day)+"일";
 if(frequency==="yearly")return "매년 "+(event.recurrence_month||base.month)+"월 "+(event.recurrence_month_day||base.day)+"일";
 if(frequency==="interval_days")return (event.recurrence_interval||1)+"일마다 반복";
 return "반복 일정";
}
function addDetailTag(text){const s=document.createElement("span");s.className="detail-tag";s.textContent=text;$("detailMeta").append(s);}
async function openDetail(occurrence){
 state.detail=occurrence;state.detailOccurrence=occurrence;$("detailTitle").textContent=occurrence.title;$("detailMeta").replaceChildren();
 addDetailTag(formatDate(occurrence.occurrenceStart,{year:"numeric",month:"long",day:"numeric",weekday:"long"}));
 addDetailTag(occurrence.all_day?"종일":formatTime(occurrence.occurrenceStart)+" – "+formatTime(occurrence.occurrenceEnd));
 addDetailTag(CATEGORY[occurrence.category]||"일반");addDetailTag(occurrence.creatorName);
 if(occurrence.proposed_by)addDetailTag("등록 요청 · "+memberName(occurrence.proposed_by));
 if(occurrence.recurrence_frequency!=="none")addDetailTag(recurrenceDescription(occurrence));
 if(occurrence.reminder_minutes_before)addDetailTag("알림 "+(occurrence.reminder_minutes_before===1440?"하루 전":occurrence.reminder_minutes_before===60?"1시간 전":occurrence.reminder_minutes_before+"분 전"));
 if(occurrence.isOccurrenceOverride)addDetailTag("이 날짜만 변경됨");
 $("detailNotes").textContent=occurrence.notes||"등록된 메모가 없습니다.";
 const manage=userCanManage(occurrence),repeating=(occurrence.recurrence_frequency||"none")!=="none";
 $("editEventButton").hidden=!manage;$("editEventButton").textContent=repeating?"반복 일정 전체 수정":"일정 수정";
 $("editOccurrenceButton").hidden=!(manage&&repeating);$("skipOccurrenceButton").hidden=!(manage&&repeating);
 $("deleteDetailEventButton").hidden=!manage;$("deleteDetailEventButton").textContent=repeating?"반복 일정 전체 삭제":"일정 삭제";
 $("detailDialog").showModal();
}
function openDayView(date){
 const selected=dayStart(date);state.selected=selected;state.month=monthStart(selected);state.activeDay=dateKey(selected);
 render();$("dayViewDate").textContent=formatCalendarDate(selected,{year:"numeric",month:"long",day:"numeric",weekday:"long"});
 $("dayCommentForm").reset();state.pendingMentions=[];renderPendingMentions();$("tagSuggestions").hidden=true;
 renderDaySchedules();$("dayViewDialog").showModal();void loadDayComments();
}
function renderDaySchedules(){
 const host=$("dayScheduleGroups");host.replaceChildren();const rows=occurrencesForDay(state.selected);$("dayScheduleCount").textContent=rows.length+"개";
 const groups=new Map();state.members.forEach(member=>groups.set(member.member_user_id,{member,items:[]}));
 rows.forEach(item=>{if(!groups.has(item.creator_id))groups.set(item.creator_id,{member:null,items:[]});groups.get(item.creator_id).items.push(item);});
 if(!groups.size){const empty=document.createElement("div");empty.className="empty-state";empty.textContent="이 날짜에는 아직 등록된 일정이 없어요.";host.append(empty);return;}
 groups.forEach((entry,userId)=>{
  const {member,items}=entry,group=document.createElement("section");group.className="day-schedule-group";
  const head=document.createElement("div");head.className="day-schedule-owner";const dot=document.createElement("span");dot.className="agenda-color";dot.style.background=member?safeColor(member.member_color):"#8296AA";
  const name=document.createElement("span");name.textContent=member?(member.display_name+(userId===state.user.id?" (나)":"")):"이전 참여자";head.append(dot,name);group.append(head);
  if(!items.length){const empty=document.createElement("div");empty.className="empty-state";empty.textContent="이 날짜에 등록한 일정이 없습니다.";group.append(empty);}
  items.forEach(event=>{
   const card=document.createElement("article");card.className="day-schedule-card";
   const time=document.createElement("div");time.className="day-schedule-time";time.textContent=event.all_day?"종일":formatTime(event.occurrenceStart)+" – "+formatTime(event.occurrenceEnd);
   const copy=document.createElement("div");copy.className="day-schedule-copy";const title=document.createElement("strong");title.textContent=event.title;
   const notes=document.createElement("p");notes.textContent=event.notes||"별도 메모가 없습니다.";const tags=document.createElement("div");tags.className="day-schedule-tags";
   [CATEGORY[event.category]||"일반",event.recurrence_frequency!=="none"?recurrenceDescription(event):"반복 없음"].forEach(value=>{const tag=document.createElement("span");tag.textContent=value;tags.append(tag);});
   copy.append(title,notes,tags);card.append(time,copy);
   if(userCanManage(event)){const edit=document.createElement("button");edit.type="button";edit.className="day-schedule-edit";edit.textContent="상세 / 수정";edit.addEventListener("click",()=>openDetail(event));card.append(edit);}
   group.append(card);
  });
  host.append(group);
 });
}
async function loadDayComments(){
 if(!state.room||!state.activeDay||!state.user)return;
 const roomId=state.room.id,commentDate=state.activeDay,token=++state.dayCommentRequestToken;
 const isCurrent=()=>state.room?.id===roomId&&state.activeDay===commentDate&&state.dayCommentRequestToken===token&&$("dayViewDialog").open;
 const host=$("dayCommentList");host.innerHTML='<div class="empty-state">하루 공유 댓글을 불러오는 중이에요.</div>';
 try{
  const {data:comments,error}=await state.sb.from(TABLES.dayComments)
   .select("id,room_id,comment_date,author_id,body,created_at")
   .eq("room_id",roomId).eq("comment_date",commentDate).order("created_at",{ascending:true});
  if(error)throw error;
  if(!isCurrent())return;
  state.dayComments=comments||[];
  if(state.dayComments.length){
   const readResult=await state.sb.rpc("rockey_calendar_mark_day_comments_read",{p_room_id:roomId,p_comment_date:commentDate});
   if(!isCurrent())return;
   if(readResult.error)console.warn("[ROCKEY Calendar] 읽음 기록 저장 실패:",readResult.error.message);
   const ids=state.dayComments.map(comment=>comment.id);
   const {data:reads,error:readError}=await state.sb.from(TABLES.dayReads)
    .select("comment_id,reader_id,read_at").eq("room_id",roomId).in("comment_id",ids);
   if(readError)throw readError;
   if(!isCurrent())return;
   state.dayReads=reads||[];
  }else state.dayReads=[];
  if(!isCurrent())return;
  renderDayComments();
 }catch(error){
  if(!isCurrent())return;
  console.error("[ROCKEY Calendar] 하루 댓글 조회 실패:",error);
  host.innerHTML='<div class="empty-state">공유 댓글을 불러오지 못했어요. 연결을 확인해 주세요.</div>';
 }
}
function renderDayComments(){
 const host=$("dayCommentList");host.replaceChildren();
 const comments=state.dayComments||[];$("dayCommentCount").textContent=comments.length+"개";
 if(!comments.length){const empty=document.createElement("div");empty.className="empty-state";empty.textContent="이 날짜의 첫 댓글을 남겨 보세요. 이 댓글창은 모든 참여자가 함께 사용합니다.";host.append(empty);return;}
 comments.forEach(comment=>{
  const row=document.createElement("article");row.className="day-comment-item";row.style.setProperty("--comment-color",userColor(comment.author_id));
  const head=document.createElement("div");head.className="day-comment-head";
  const avatar=document.createElement("span");avatar.className="day-comment-avatar";avatar.textContent=memberName(comment.author_id).slice(0,1);
  const author=document.createElement("strong");author.className="day-comment-author";author.textContent=memberName(comment.author_id)+(comment.author_id===state.user.id?" (나)":"");
  const time=document.createElement("time");time.className="day-comment-time";time.textContent=formatDate(new Date(comment.created_at),{month:"numeric",day:"numeric"})+" "+formatTime(new Date(comment.created_at));
  head.append(avatar,author,time);
  const body=document.createElement("div");body.className="day-comment-body";body.textContent=comment.body;
  const receipts=state.dayReads.filter(read=>read.comment_id===comment.id);
  const readerNames=receipts.map(read=>memberName(read.reader_id));
  const eligibleReaders=Math.max(0,state.members.length-1);
  const readLine=document.createElement("div");readLine.className="day-comment-readers";
  const summary=document.createElement("strong");summary.textContent="읽음 "+receipts.length+"/"+eligibleReaders+"명";
  const names=document.createElement("span");names.textContent=readerNames.length?" · "+readerNames.join(", "):" · 아직 읽은 사람이 없습니다.";
  readLine.append(summary,names);
  row.append(head,body,readLine);host.append(row);
 });
}
function renderPendingMentions(){
 const host=$("pendingMentions");host.replaceChildren();
 state.pendingMentions.forEach(user=>{
  const pill=document.createElement("span");pill.className="mention-pill";
  const label=document.createElement("span");label.textContent="@"+user.display_name;
  const remove=document.createElement("button");remove.type="button";remove.textContent="×";remove.setAttribute("aria-label",user.display_name+" 태그 제거");
  remove.addEventListener("click",()=>{
   const textarea=$("dayCommentBody");const token="@"+user.display_name;
   const index=textarea.value.indexOf(token);if(index>=0)textarea.setRangeText("",index,index+token.length,"end");
   state.pendingMentions=state.pendingMentions.filter(item=>item.member_user_id!==user.member_user_id);renderPendingMentions();updateTagSuggestions();
  });
  pill.append(label,remove);host.append(pill);
 });
}
function updateTagSuggestions(){
 const textarea=$("dayCommentBody"),host=$("tagSuggestions"),caret=textarea.selectionStart||0,before=textarea.value.slice(0,caret);
 const match=before.match(/(^|\s)@([^\s@]*)$/u);
 if(!match){host.hidden=true;host.replaceChildren();return;}
 const query=match[2].toLocaleLowerCase("ko-KR");
 const matches=state.members.filter(member=>member.member_user_id!==state.user.id&&
  member.display_name.toLocaleLowerCase("ko-KR").includes(query)&&
  !state.pendingMentions.some(selected=>selected.member_user_id===member.member_user_id)).slice(0,8);
 host.replaceChildren();
 if(!matches.length){host.hidden=true;return;}
 matches.forEach(member=>{
  const button=document.createElement("button");button.type="button";button.className="tag-option";
  const avatar=document.createElement("span");avatar.className="member-avatar";avatar.style.setProperty("--member-color",safeColor(member.member_color));avatar.textContent=member.display_name.slice(0,1);
  const label=document.createElement("span");label.textContent="@"+member.display_name;
  button.append(avatar,label);
  button.addEventListener("mousedown",event=>event.preventDefault());
  button.addEventListener("click",()=>insertMention(member));
  host.append(button);
 });
 host.hidden=false;
}
function insertMention(member){
 const textarea=$("dayCommentBody"),caret=textarea.selectionStart||0,before=textarea.value.slice(0,caret),at=before.lastIndexOf("@");
 if(at<0)return;
 textarea.setRangeText("@"+member.display_name+" ",at,caret,"end");
 if(!state.pendingMentions.some(item=>item.member_user_id===member.member_user_id))state.pendingMentions.push(member);
 renderPendingMentions();updateTagSuggestions();textarea.focus();
}
async function postDayComment(event){
 event.preventDefault();const body=$("dayCommentBody").value.trim();
 if(!body||!state.room||!state.activeDay)return;
 const roomId=state.room.id,commentDate=state.activeDay;
 const mentioned=state.pendingMentions.filter(member=>body.includes("@"+member.display_name)).map(member=>member.member_user_id);
 const button=$("postDayComment");if(button.disabled)return;button.disabled=true;
 try{
  const {error}=await state.sb.rpc("rockey_calendar_post_day_comment",{
   p_room_id:roomId,p_comment_date:commentDate,p_body:body,p_mentioned_user_ids:mentioned
  });
  if(error)throw error;
  if(state.room?.id===roomId&&state.activeDay===commentDate){
   if($("dayCommentBody").value.trim()===body){
    $("dayCommentBody").value="";state.pendingMentions=[];renderPendingMentions();$("tagSuggestions").hidden=true;
   }
   if($("dayViewDialog").open)await loadDayComments();
  }else notice("댓글을 등록했어요. 선택했던 날짜의 공유 댓글에 저장됐어요.");
 }catch(error){
  console.error("[ROCKEY Calendar] 댓글 작성 실패:",error);
  if(state.room?.id===roomId&&state.activeDay===commentDate&&$("dayViewDialog").open){
   const message=document.createElement("div");message.className="empty-state";message.style.color="#ffb7bd";message.textContent="댓글을 등록하지 못했어요. "+(error.message||"다시 시도해 주세요.");
   $("dayCommentList").prepend(message);
  }else notice("댓글을 등록하지 못했어요. "+(error.message||"다시 시도해 주세요."),true);
 }finally{button.disabled=false;}
}
async function loadRoomData(){
 if(!state.room)return;
 const roomId=state.room.id,range=currentRange(),token=++state.rangeRequestToken,proposalToken=++state.proposalRequestToken;
 const overrideFrom=civilDateFromKey(dateKey(range.from));overrideFrom.setUTCDate(overrideFrom.getUTCDate()-366);
 const [members,events,colors,proposals,management,overrides]=await Promise.all([
  state.sb.rpc("rockey_calendar_room_members",{p_room_id:roomId}),
  state.sb.rpc("rockey_calendar_events_for_range",{p_room_id:roomId,p_from:dateKey(range.from),p_to_exclusive:dateKey(range.to)}),
  state.sb.from(TABLES.dayColors).select("calendar_date,color").eq("room_id",roomId).gte("calendar_date",dateKey(range.from)).lt("calendar_date",dateKey(range.to)),
  state.sb.from(TABLES.proposals).select("*").eq("room_id",roomId).order("created_at",{ascending:false}).limit(50),
  state.sb.from(TABLES.management).select("*").eq("room_id",roomId).in("status",["pending","approved"]).order("created_at",{ascending:false}).limit(100),
  state.sb.from(TABLES.overrides).select("*").eq("room_id",roomId).gte("occurrence_date",dateKey(overrideFrom)).lt("occurrence_date",dateKey(range.to))
 ]);
 if(state.room?.id!==roomId||token!==state.rangeRequestToken)return;
 if(members.error?.code==="42501"){await recoverUnavailableRoom(roomId);return;}
 if(members.error)throw members.error;if(events.error)throw events.error;if(colors.error)throw colors.error;if(proposals.error)throw proposals.error;if(management.error)throw management.error;if(overrides.error)throw overrides.error;
 state.members=members.data||[];state.memberMap=new Map(state.members.map(member=>[member.member_user_id,member]));
 state.roomRole=state.members.find(member=>member.member_user_id===state.user.id)?.role||"member";
 state.events=events.data||[];
 if(proposalToken===state.proposalRequestToken)state.proposals=proposals.data||[];
 state.management=management.data||[];
 state.overrides=new Map((overrides.data||[]).map(row=>[row.event_id+"::"+row.occurrence_date,row]));
 state.dayColors=new Map((colors.data||[]).filter(row=>isDateColor(row.color)).map(row=>[row.calendar_date,row.color.toUpperCase()]));
 renderRoomHeader();render();
 if($("deletionManagerDialog").open)void loadDeletionManager().catch(error=>notice("삭제·복구 목록을 새로고침하지 못했어요. "+(error.message||""),true));
}
function refreshRoomData(roomId=state.room?.id){
 if(!roomId||state.room?.id!==roomId)return Promise.resolve();
 return loadRoomData().catch(error=>{
  console.error("[ROCKEY Calendar] 최신 데이터 동기화 실패:",error);
  if(state.room?.id===roomId)notice("캘린더 최신 내용을 불러오지 못했어요. "+(error.message||"연결 상태를 확인해 주세요."),true);
 });
}
function subscribeRoom(roomId){
 if(state.channel)state.sb.removeChannel(state.channel);
 const channel=state.sb.channel("rockey-calendar-room-"+roomId);state.channel=channel;
 channel
  .on("postgres_changes",{event:"*",schema:"public",table:TABLES.events,filter:"room_id=eq."+roomId},()=>{void refreshRoomData(roomId);})
  .on("postgres_changes",{event:"*",schema:"public",table:TABLES.overrides,filter:"room_id=eq."+roomId},()=>{void refreshRoomData(roomId);})
  .on("postgres_changes",{event:"*",schema:"public",table:TABLES.members,filter:"room_id=eq."+roomId},()=>{void refreshRoomData(roomId);})
  .on("postgres_changes",{event:"*",schema:"public",table:TABLES.management,filter:"room_id=eq."+roomId},()=>{void loadManagement();})
 .on("postgres_changes",{event:"*",schema:"public",table:TABLES.proposals,filter:"room_id=eq."+roomId},()=>{loadProposals().catch(error=>{console.error(error);if(state.room?.id===roomId)notice("일정 제안 목록을 새로 불러오지 못했어요.",true);});})
  .on("postgres_changes",{event:"*",schema:"public",table:TABLES.dayColors,filter:"room_id=eq."+roomId},payload=>{
   if(state.room?.id!==roomId)return;
   const row=payload.new||payload.old;if(!row?.calendar_date)return;
   if(payload.eventType==="DELETE")state.dayColors.delete(row.calendar_date);else if(isDateColor(row.color))state.dayColors.set(row.calendar_date,row.color.toUpperCase());
   render();
  })
  .on("postgres_changes",{event:"*",schema:"public",table:TABLES.dayComments,filter:"room_id=eq."+roomId},()=>{if(state.room?.id===roomId&&$("dayViewDialog").open)void loadDayComments();})
  .on("postgres_changes",{event:"*",schema:"public",table:TABLES.dayReads,filter:"room_id=eq."+roomId},()=>{if(state.room?.id===roomId&&$("dayViewDialog").open)void loadDayComments();})
  .subscribe(status=>{
   if(state.channel!==channel||state.room?.id!==roomId)return;
   $("liveState").textContent=status==="SUBSCRIBED"?"실시간 연결":status==="CHANNEL_ERROR"?"연결 오류":status==="TIMED_OUT"?"연결 지연":status==="CLOSED"?"연결 종료":"연결 중";
  });
}
function fillRecurrenceSelectors(){
 const monthDay=$("recurrenceMonthDay"),yearDay=$("recurrenceYearDay"),month=$("recurrenceMonth");
 for(let d=1;d<=31;d++){const a=document.createElement("option");a.value=String(d);a.textContent=d+"일";monthDay.append(a.cloneNode(true));yearDay.append(a);}
 for(let m=1;m<=12;m++){const o=document.createElement("option");o.value=String(m);o.textContent=m+"월";month.append(o);}
}
function wire(){
 wireCalendarSwipe();
 $("createRoomButton").addEventListener("click",openCreateRoom);$("createRoomSubmit").addEventListener("click",()=>{});
 $("roomForm").addEventListener("submit",createRoom);$("roomUserSearch").addEventListener("input",()=>scheduleSearch("roomUserSearch","roomSearchResults","create"));
 $("inviteUserSearch").addEventListener("input",()=>scheduleSearch("inviteUserSearch","inviteSearchResults","invite"));
 $("roomInviteButton").addEventListener("click",openInviteDialog);$("lockedInviteButton").addEventListener("click",openInviteDialog);
 $("manageCalendarPermissionsButton").addEventListener("click",openManagementDialog);$("deletionManagerButton").addEventListener("click",openDeletionManager);
  $("leaveRoomButton").addEventListener("click",leaveRoom);$("proposeEventButton").addEventListener("click",()=>openEventEditor(null,null,"proposal"));$("manageProposalsButton").addEventListener("click",openProposalInbox);
 $("addEventButton").addEventListener("click",()=>openEventEditor());$("addEventFromDayButton").addEventListener("click",()=>{$("dayViewDialog").close();openEventEditor();});$("eventForm").addEventListener("submit",saveEvent);$("deleteEventButton").addEventListener("click",deleteEvent);
 $("eventTargetUser").addEventListener("change",setEventTargetSelectionUI);$("deleteDetailEventButton").addEventListener("click",deleteDetailEvent);$("deleteSelectedEventsButton").addEventListener("click",deleteSelectedEvents);$("bulkDeleteSelectAll").addEventListener("change",event=>{$("deletableEventList").querySelectorAll(".bulk-delete-checkbox").forEach(box=>{box.checked=event.target.checked;});updateBulkDeleteCount();});$("dayCommentForm").addEventListener("submit",postDayComment);$("dayCommentBody").addEventListener("input",updateTagSuggestions);$("dayCommentBody").addEventListener("click",updateTagSuggestions);$("dayCommentBody").addEventListener("keyup",updateTagSuggestions);
 $("editEventButton").addEventListener("click",()=>{const event=state.detailOccurrence;$("detailDialog").close();openEventEditor(state.events.find(row=>row.id===event.id)||event);});
 $("editOccurrenceButton").addEventListener("click",()=>{const event=state.detailOccurrence;$("detailDialog").close();openEventEditor(event,null,"own",true);});
 $("skipOccurrenceButton").addEventListener("click",skipEventOccurrence);
 $("eventScheduleType").addEventListener("change",setEventScheduleTypeUI);$("recurrenceFrequency").addEventListener("change",setRecurrenceUI);
 $("prevPeriod").addEventListener("click",()=>changePeriod(-1));$("nextPeriod").addEventListener("click",()=>changePeriod(1));
 document.querySelectorAll("[data-view-mode]").forEach(button=>button.addEventListener("click",()=>setCalendarView(button.dataset.viewMode)));
 $("calendarSearch").addEventListener("input",applyCalendarFilters);$("calendarCategoryFilter").addEventListener("change",applyCalendarFilters);$("calendarMemberFilter").addEventListener("change",applyCalendarFilters);
 $("clearCalendarFilters").addEventListener("click",()=>{$("calendarSearch").value="";$("calendarCategoryFilter").value="all";$("calendarMemberFilter").value="all";applyCalendarFilters();});
 $("goToday").addEventListener("click",()=>{state.selected=civilDateFromKey(seoulDateKey(new Date()));state.month=monthStart(state.selected);void refreshRoomData();});
 $("openDateColorPanel").addEventListener("click",toggleDateColorPanel);
 $("dateColorSwatches").addEventListener("click",event=>{const button=event.target.closest("[data-date-color]");if(button)chooseDateColor(button.dataset.dateColor);});
 $("startDateColorSelection").addEventListener("click",beginDateColorSelection);
 $("finishDateColorSelection").addEventListener("click",finishDateColorSelection);
 $("cancelDateColorSelection").addEventListener("click",cancelDateColorSelection);
 document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>$(b.dataset.close).close()));
 ["roomDialog","inviteDialog","eventDialog","detailDialog","dayViewDialog","proposalDialog","managementDialog","deletionManagerDialog"].forEach(id=>$(id).addEventListener("click",e=>{if(e.target===$(id))$(id).close();}));
 const setAllDayRange=(checkboxId,startId,endId)=>$(checkboxId).addEventListener("change",()=>{
   if(!$(checkboxId).checked)return;
   const startDate=$(startId).value.slice(0,10),endDate=$(endId).value.slice(0,10)||startDate;
   if(startDate){$(startId).value=startDate+"T00:00";$(endId).value=endDate+"T23:59";}
  });
  setAllDayRange("singleAllDay","eventStart","eventEnd");
  setAllDayRange("recurrenceAllDay","recurrenceStart","recurrenceEnd");
}
async function init(){
 try{
  fillRecurrenceSelectors();wire();const sb=getClient();const {data:{session},error}=await sb.auth.getSession();if(error)throw error;
  if(!session?.user){$("loginLink").hidden=false;showLoginRequired();$("roomList").innerHTML='<div class="empty-state">로그인한 뒤 내 공유 캘린더와 초대를 확인할 수 있어요.</div>';return;}
  state.user=session.user;$("loginLink").hidden=true;
  const params=new URLSearchParams(location.search);
  await loadRooms(params.get("room"));
  const dateParam=params.get("date");
  if(state.room&&/^\d{4}-\d{2}-\d{2}$/.test(dateParam||"")){
   const targetDate=civilDateFromKey(dateParam);
   if(Number.isFinite(targetDate.getTime())&&dateKey(targetDate)===dateParam){
    state.selected=targetDate;state.month=monthStart(targetDate);await loadRoomData();
   }
  }
  if(params.get("joined")==="1")notice("공유 캘린더 참여가 완료됐어요.");
  if(params.get("proposals")==="1"&&state.room){const proposalRoomId=state.room.id;setTimeout(()=>{if(state.room?.id===proposalRoomId)void openProposalInbox();},180);}
  sb.auth.onAuthStateChange((_event,next)=>{if(!next?.user){location.href="./login.html";}});
  window.addEventListener("focus",()=>{if(state.room)void refreshRoomData(state.room.id);});
 }catch(e){console.error("[ROCKEY Calendar]",e);notice("공유 캘린더를 초기화하지 못했어요. "+(e.message||"연결 상태를 확인해 주세요."),true);}
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else void init();
})();