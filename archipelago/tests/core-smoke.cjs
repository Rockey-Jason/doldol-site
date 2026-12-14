const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let source=html.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1];
source=source.replace(/\}\)\(\);\s*$/, "window.__ARCH_TEST__={generateWorld,createGame,setup,gameRef:()=>game,setGameCount:n=>{setup.count=n;setup.mapId=1;setupWorld()},advanceTurn,doBuild,findTile,selectedRef:()=>selectedTileId,panRef:()=>({...viewPan})};})();");
class ClassList{add(){}remove(){}toggle(){}contains(){return false}}
class Element{
 constructor(id){this.id=id;this.style={};this.dataset={};this.classList=new ClassList();this.disabled=false;this.value='';this.textContent='';this.innerHTML='';this.clientWidth=900;this.clientHeight=560;this.listeners={};}
 addEventListener(type,fn){(this.listeners[type]||=[]).push(fn)}
 fire(type,event){for(const fn of this.listeners[type]||[])fn(Object.assign({target:this},event))}
 getBoundingClientRect(){return{left:0,top:0,width:this.clientWidth,height:this.clientHeight}}
 setPointerCapture(){}releasePointerCapture(){}hasPointerCapture(){return false}
}
const context=new Proxy({}, {get(t,p){if(p==='createRadialGradient'||p==='createLinearGradient')return()=>({addColorStop(){}});if(!(p in t))t[p]=()=>{};return t[p]},set(t,p,v){t[p]=v;return true}});
const elements=new Map();
const get=id=>{if(!elements.has(id)){const e=new Element(id);if(id==='worldCanvas')e.getContext=()=>context;elements.set(id,e)}return elements.get(id)};
const storage={};
const localStorage={getItem:k=>storage[k]??null,setItem:(k,v)=>storage[k]=v};
const timers=[];
const windowObj={devicePixelRatio:1,addEventListener(){},location:{protocol:'https:',hostname:'localhost'}};
const document={getElementById:get,querySelectorAll:()=>[],addEventListener(){}};
windowObj.window=windowObj;
const sandbox={window:windowObj,document,localStorage,location:windowObj.location,console,Math,Date,JSON,Array,Object,String,Number,Boolean,Set,Map,Error,parseInt,parseFloat,setTimeout:fn=>(timers.push(fn),timers.length),clearTimeout(){}};
vm.runInNewContext(source,sandbox,{timeout:15000});
const api=windowObj.__ARCH_TEST__;
assert(api,'game test hooks initialized');
let maps=0,islands=0,tiles=0;
for(let count=2;count<=4;count++)for(let id=1;id<=100;id++){
 const world=api.generateWorld(id,count);maps++;
 assert.equal(world.islands.filter(i=>i.type==='main').length,count);
 assert(world.islands.filter(i=>i.type==='main').every(i=>i.specialty===null));
 assert(world.islands.filter(i=>i.type!=='main').every(i=>Boolean(i.specialty)));
 const ids=Object.values(world.tiles).map(t=>t.id);
 assert.equal(new Set(ids).size,ids.length);
 for(const island of world.islands){assert(island.tileIds.length>0);for(const id of island.tileIds)assert(Object.values(world.tiles).some(t=>t.id===id))}
 islands+=world.islands.length;tiles+=ids.length;
}
for(let count=2;count<=4;count++){
 api.setGameCount(count);api.createGame();
 let game=api.gameRef();assert.equal(game.players.length,count);assert.equal(game.players[0].productionCount,1);
 const produced=game.players[0].productionCount;
 api.advanceTurn();game=api.gameRef();assert.equal(game.turnIndex,1);assert.equal(game.players[0].productionCount,produced);
 for(let i=1;i<count;i++)api.advanceTurn();
 game=api.gameRef();assert.equal(game.round,2);assert.equal(game.turnIndex,0);assert.equal(game.players[0].productionCount,produced+1);
 const human=game.players[0],home=game.world.islands.find(i=>i.id===human.mainIslandId);
 const free=home.tileIds.map(id=>api.findTile(id)).find(t=>!game.players.some(p=>p.buildings.some(b=>b.tileId===t.id)));
 assert(free);const wood=human.resources.wood;api.doBuild('farm',free);game=api.gameRef();
 assert(game.players[0].buildings.some(b=>b.type==='farm'&&b.tileId===free.id));assert.equal(human.resources.wood,wood-3);assert.equal(game.awaitingNext,true);
}
api.setGameCount(2);api.createGame();
const game=api.gameRef(),canvas=get('worldCanvas'),tile=Object.values(game.world.tiles)[0];
const size=Math.min((canvas.clientWidth-42)/20,(canvas.clientHeight-34)/17);
const x=canvas.clientWidth/2+size*Math.sqrt(3)*(tile.q+tile.r/2),y=canvas.clientHeight/2+size*1.5*tile.r;
canvas.fire('pointerdown',{pointerId:1,clientX:x,clientY:y});canvas.fire('pointerup',{pointerId:1,clientX:x,clientY:y});
assert.equal(api.selectedRef(),tile.id);
const before=api.panRef();
canvas.fire('pointerdown',{pointerId:2,clientX:x,clientY:y});canvas.fire('pointermove',{pointerId:2,clientX:x+24,clientY:y+12});canvas.fire('pointerup',{pointerId:2,clientX:x+24,clientY:y+12});
assert.notDeepEqual(api.panRef(),before);
console.log(JSON.stringify({status:'PASS',maps:maps,islands:islands,tiles:tiles,players:[2,3,4],checks:['major/minor island rules','unique tile references','once-per-round production','construction cost','tap selection','drag pan']},null,2));