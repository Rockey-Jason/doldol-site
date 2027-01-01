import test from "node:test";
import assert from "node:assert/strict";
import {PERFORMANCE_TIERS,VISUAL_QUALITY_CONTRACT,analyzeDeviceProfile,createAdaptivePerformanceGovernor} from "./performance-runtime.js";
function feed(governor,frameMs,renderMs=frameMs){let change=null;for(let i=0,n=Math.ceil(1800/frameMs)+1;i<n;i++){governor.recordRenderFrame(renderMs);change=governor.pushFrame(frameMs)||change;}return change;}
function visual(t){return JSON.stringify({pixel:t.maxPixelRatio,interval:t.renderIntervalMs,stride:t.animationStride,range:t.animationRange,shadows:t.shadows,fog:t.fogDensity,far:t.cameraFar});}
function initialVisual(governor){return visual(PERFORMANCE_TIERS.find(t=>t.id===governor.snapshot().initialTier));}
test("the four device-start profiles retain their original visual-quality settings",()=>{
 const expected={
  high:{pixel:1.2,interval:1000/60,stride:1,range:2400,shadows:true,fog:.00092,far:1320},
  balanced:{pixel:1.02,interval:1000/60,stride:1,range:1900,shadows:false,fog:.00102,far:1120},
  performance:{pixel:.86,interval:20,stride:2,range:1350,shadows:false,fog:.00118,far:920},
  emergency:{pixel:.68,interval:1000/30,stride:3,range:900,shadows:false,fog:.00142,far:760}
 };
 for(const [id,profile] of Object.entries(expected)){
  const tier=PERFORMANCE_TIERS.find(t=>t.id===id);
  assert.ok(tier);
  assert.deepEqual({pixel:tier.maxPixelRatio,interval:tier.renderIntervalMs,stride:tier.animationStride,range:tier.animationRange,shadows:tier.shadows,fog:tier.fogDensity,far:tier.cameraFar},profile);
 }
 assert.equal(VISUAL_QUALITY_CONTRACT.adaptiveVisualDegrade,false);
 assert.equal(VISUAL_QUALITY_CONTRACT.profileLockedToInitialTier,true);
});
test("touch devices keep the original performance startup profile",()=>{
 const p=analyzeDeviceProfile({viewportWidth:390,viewportHeight:844,devicePixelRatio:3,cpuCores:8,memoryGB:8,coarsePointer:true,maxTextureSize:8192});
 assert.equal(p.compactDevice,true);assert.equal(p.initialTier,"performance");assert.equal(PERFORMANCE_TIERS.find(t=>t.id===p.initialTier).maxPixelRatio,.86);
});
test("high-memory desktop starts at the highest original profile",()=>{
 const p=analyzeDeviceProfile({viewportWidth:1920,viewportHeight:1080,devicePixelRatio:1.5,cpuCores:12,memoryGB:16,maxTextureSize:16384});assert.equal(p.highEndDevice,true);assert.equal(p.initialTier,"high");
});
test("unknown hardware gets a safe balanced startup profile",()=>{
 const p=analyzeDeviceProfile({viewportWidth:1366,viewportHeight:768,devicePixelRatio:1});assert.equal(p.initialTier,"balanced");assert.equal(p.memoryGB,null);assert.equal(p.cpuCores,null);
});
test("weak CPU, memory, GPU and data-saver signals are detected",()=>{
 const p=analyzeDeviceProfile({viewportWidth:1440,viewportHeight:900,cpuCores:2,memoryGB:2,maxTextureSize:2048,saveData:true});assert.equal(p.lowEndDevice,true);assert.equal(p.initialTier,"performance");assert.ok(p.reasons.length>=3);
});
test("sustained frame pressure updates diagnostics while the initial visual profile remains immutable",()=>{
 const p=analyzeDeviceProfile({viewportWidth:1920,cpuCores:12,memoryGB:16}),g=createAdaptivePerformanceGovernor(p),locked=initialVisual(g);
 feed(g,34);assert.equal(g.snapshot().tier,"high");feed(g,34);assert.equal(g.snapshot().tier,"balanced");assert.equal(initialVisual(g),locked);
 feed(g,33);feed(g,33);assert.equal(g.snapshot().tier,"performance");assert.equal(g.snapshot().totalDowngrades,2);assert.equal(initialVisual(g),locked);
});
test("GPU-limited frames are measured without changing the original low-end visual profile",()=>{
 const p=analyzeDeviceProfile({viewportWidth:1920,cpuCores:2,memoryGB:4}),g=createAdaptivePerformanceGovernor(p),locked=initialVisual(g);
 feed(g,1000/60,32);feed(g,1000/60,32);assert.equal(g.snapshot().tier,"emergency");assert.equal(initialVisual(g),locked);
});
test("severe hitches update the governor without altering the renderer startup profile",()=>{
 const p=analyzeDeviceProfile({viewportWidth:1920,cpuCores:12,memoryGB:16}),g=createAdaptivePerformanceGovernor(p),locked=initialVisual(g);
 feed(g,55);assert.equal(g.snapshot().tier,"balanced");assert.equal(initialVisual(g),locked);
});
test("stable periods recover diagnostics without changing the startup profile",()=>{
 const p=analyzeDeviceProfile({viewportWidth:390,coarsePointer:true,cpuCores:8,memoryGB:8}),g=createAdaptivePerformanceGovernor(p),locked=initialVisual(g);
 for(let i=0;i<5;i++)feed(g,10);assert.equal(g.snapshot().tier,"performance");feed(g,10);assert.equal(g.snapshot().tier,"balanced");assert.equal(g.snapshot().totalRecoveries,1);assert.equal(initialVisual(g),locked);
});
test("background resume gaps are ignored while foreground stalls are measured",()=>{
 const g=createAdaptivePerformanceGovernor(analyzeDeviceProfile({viewportWidth:1280,cpuCores:8,memoryGB:8}));assert.equal(g.pushFrame(1500),null);assert.equal(g.snapshot().samples,0);
 for(let i=0;i<12;i++)g.pushFrame(250);assert.equal(g.snapshot().tier,"balanced");assert.equal(g.snapshot().totalDowngrades,1);
});
test("simulation-cost telemetry is independent from render timing",()=>{
 const g=createAdaptivePerformanceGovernor(analyzeDeviceProfile({viewportWidth:1280}));g.recordSimulationCost(18.245);g.recordSimulationCost(4.5);assert.equal(g.snapshot().lastSimulationCostMs,4.5);assert.equal(g.snapshot().maxSimulationCostMs,18.25);
});
