export const VISUAL_QUALITY_CONTRACT=Object.freeze({
  adaptiveVisualDegrade:false,
  profileLockedToInitialTier:true
});
const makeTier=(id,label,targetFps,maxPixelRatio,renderIntervalMs,animationStride,animationRange,shadows,fogDensity,cameraFar,degradeFps,degradeP95,recoverFps,recoverP95)=>Object.freeze({
  id,label,targetFps,maxPixelRatio,renderIntervalMs,animationStride,animationRange,shadows,fogDensity,cameraFar,
  degradeFps,degradeP95,recoverFps,recoverP95
});
export const PERFORMANCE_TIERS=Object.freeze([
  makeTier("high","높음",60,1.2,1000/60,1,2400,true,.00092,1320,46,24,56,18.8),
  makeTier("balanced","균형",60,1.02,1000/60,1,1900,false,.00102,1120,42,27,57,18.5),
  makeTier("performance","성능",50,.86,20,2,1350,false,.00118,920,40,30,56,18.5),
  makeTier("emergency","최저 부하",30,.68,1000/30,3,900,false,.00142,760,0,Infinity,54,18)
]);
const TIER_INDEX=new Map(PERFORMANCE_TIERS.map((tier,index)=>[tier.id,index]));
const finitePositive=value=>Number.isFinite(Number(value))&&Number(value)>0;
const percentile=(values,fraction)=>{if(!values.length)return 0;const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.min(sorted.length-1,Math.max(0,Math.ceil(sorted.length*fraction)-1))];};
export function analyzeDeviceProfile(input={}){
 const viewportWidth=finitePositive(input.viewportWidth)?Number(input.viewportWidth):1280,viewportHeight=finitePositive(input.viewportHeight)?Number(input.viewportHeight):720,devicePixelRatio=finitePositive(input.devicePixelRatio)?Number(input.devicePixelRatio):1;
 const cpuCores=finitePositive(input.cpuCores)?Math.floor(Number(input.cpuCores)):null,memoryGB=finitePositive(input.memoryGB)?Number(input.memoryGB):null,maxTextureSize=finitePositive(input.maxTextureSize)?Math.floor(Number(input.maxTextureSize)):null;
 const compactDevice=viewportWidth<=760||input.coarsePointer===true||input.mobilePlatform===true,saveData=input.saveData===true;
 const knownLowMemory=memoryGB!==null&&memoryGB<=4,knownLowCpu=cpuCores!==null&&cpuCores<=4,weakGpuLimit=maxTextureSize!==null&&maxTextureSize<4096;
 const lowEndDevice=compactDevice||knownLowMemory||knownLowCpu||weakGpuLimit||saveData;
 const highEndDevice=!compactDevice&&!saveData&&memoryGB!==null&&memoryGB>=8&&cpuCores!==null&&cpuCores>=8&&(maxTextureSize===null||maxTextureSize>=8192);
 const initialTier=highEndDevice?"high":lowEndDevice?"performance":"balanced",reasons=[];
 if(compactDevice)reasons.push("작은 화면 또는 터치 기기");if(knownLowMemory)reasons.push("메모리 여유가 적은 기기");if(knownLowCpu)reasons.push("CPU 코어 수가 적은 기기");if(weakGpuLimit)reasons.push("그래픽 최대 텍스처 크기 제한");if(saveData)reasons.push("데이터 절약 모드");if(!reasons.length)reasons.push(highEndDevice?"고성능 데스크톱 기준":"일반 기기 기준");
 return {viewportWidth,viewportHeight,devicePixelRatio,cpuCores,memoryGB,maxTextureSize,compactDevice,lowEndDevice,highEndDevice,saveData,initialTier,reasons};
}
export function createAdaptivePerformanceGovernor(profile=analyzeDeviceProfile(),options={}){
 const windowDurationMs=Math.max(500,Number(options.windowDurationMs)||1800),degradeWindowsRequired=Math.max(1,Math.floor(Number(options.degradeWindowsRequired)||2)),recoverWindowsRequired=Math.max(2,Math.floor(Number(options.recoverWindowsRequired)||6));
 let tierIndex=TIER_INDEX.get(options.initialTier)??TIER_INDEX.get(profile.initialTier)??1;const initialTierIndex=tierIndex,maximumTierIndex=profile.highEndDevice?0:1;
 let badWindows=0,goodWindows=0,frameWindow=[],windowDuration=0,renderFrameWindow=[],renderWindowDuration=0;
 let lastWindow={fps:0,frameP50Ms:0,frameP95Ms:0,samples:0,state:"측정 중",changed:false},lastSimulationCostMs=0,maxSimulationCostMs=0,totalDowngrades=0,totalRecoveries=0;
 let lastChangeReason="기기 성능 분석 결과로 초기 품질을 설정했습니다.";
 const currentTier=()=>PERFORMANCE_TIERS[tierIndex];
 function snapshot(){const tier=currentTier();return {tier:tier.id,tierLabel:tier.label,targetFps:tier.targetFps,renderIntervalMs:tier.renderIntervalMs,animationStride:tier.animationStride,deviceProfile:profile,fps:lastWindow.fps,frameP50Ms:lastWindow.frameP50Ms,frameP95Ms:lastWindow.frameP95Ms,samples:lastWindow.samples,renderFps:lastWindow.renderFps||0,renderFrameP95Ms:lastWindow.renderFrameP95Ms||0,renderSamples:lastWindow.renderSamples||0,state:lastWindow.state,lastSimulationCostMs:Number(lastSimulationCostMs.toFixed(2)),maxSimulationCostMs:Number(maxSimulationCostMs.toFixed(2)),totalDowngrades,totalRecoveries,lastChangeReason,stableWindows:goodWindows,pressureWindows:badWindows,initialTier:PERFORMANCE_TIERS[initialTierIndex].id};}
 function recordSimulationCost(ms){if(!Number.isFinite(ms)||ms<0)return;lastSimulationCostMs=ms;maxSimulationCostMs=Math.max(maxSimulationCostMs,ms);}
 function recordRenderFrame(ms){if(!Number.isFinite(ms)||ms<=0||ms>1000)return;const v=Math.min(250,ms);renderFrameWindow.push(v);renderWindowDuration+=v;if(renderFrameWindow.length>240)renderWindowDuration-=renderFrameWindow.shift();}
 function pushFrame(ms){
  if(!Number.isFinite(ms)||ms<=0||ms>1000)return null;const v=Math.min(250,ms);frameWindow.push(v);windowDuration+=v;if(frameWindow.length>240)windowDuration-=frameWindow.shift();
  if(windowDuration<windowDurationMs||frameWindow.length<12)return null;
  const samples=frameWindow.length,fps=samples*1000/windowDuration,p50=percentile(frameWindow,.5),p95=percentile(frameWindow,.95),tier=currentTier(),renderSamples=renderFrameWindow.length;
  const renderFps=renderSamples>=12?renderSamples*1000/renderWindowDuration:null,renderP95=renderSamples>=12?percentile(renderFrameWindow,.95):0;
  const renderOverloaded=renderFps!==null&&renderFps<tier.targetFps*.82,renderComfortable=renderFps===null||renderFps>=tier.targetFps*.95;
  const overloaded=fps<tier.degradeFps||p95>tier.degradeP95||renderOverloaded,stable=fps>=tier.recoverFps&&p95<=tier.recoverP95&&renderComfortable;let changed=false;
  if(overloaded&&tierIndex<PERFORMANCE_TIERS.length-1){badWindows++;goodWindows=0;if(fps<20||p95>48||badWindows>=degradeWindowsRequired){tierIndex=Math.min(PERFORMANCE_TIERS.length-1,tierIndex+1);totalDowngrades++;changed=true;badWindows=0;lastChangeReason="프레임 지연이 지속됩니다. 현재 시작 그래픽 프로필은 유지합니다.";}}
  else if(stable&&tierIndex>maximumTierIndex){goodWindows++;badWindows=0;if(goodWindows>=recoverWindowsRequired){tierIndex=Math.max(0,tierIndex-1);totalRecoveries++;changed=true;goodWindows=0;lastChangeReason="프레임 여유가 회복되었습니다. 현재 시작 그래픽 프로필을 유지합니다.";}}
  else{badWindows=Math.max(0,badWindows-1);goodWindows=0;}
  lastWindow={fps:Math.round(fps),frameP50Ms:Number(p50.toFixed(2)),frameP95Ms:Number(p95.toFixed(2)),samples,renderFps:renderFps===null?0:Math.round(renderFps),renderFrameP95Ms:Number(renderP95.toFixed(2)),renderSamples,state:overloaded?"부하 감지":stable?"안정":"관찰 중",changed};
  frameWindow=[];windowDuration=0;renderFrameWindow=[];renderWindowDuration=0;return changed?snapshot():null;
 }
 return {pushFrame,recordRenderFrame,recordSimulationCost,snapshot,currentTier,getTierIndex:()=>tierIndex};
}
