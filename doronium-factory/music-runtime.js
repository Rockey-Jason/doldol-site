/* Original, score-driven Doronium Factory soundtrack.
 * All 40 cues are composed in this module and synthesized locally with Web Audio.
 * No remote music service, external audio file, or paid asset is required.
 */
export const FACTORY_MUSIC_CROSSFADE_SECONDS = 7;
export const FACTORY_MUSIC_TRACK_SECONDS = 120;
export const FACTORY_MUSIC_TRACKS_PER_TIER = 5;

const PROGRESSIONS = [
  [0,4,5,3,0,4,3,4],
  [5,3,0,4,5,4,3,4],
  [0,3,4,4,0,5,3,4],
  [1,4,0,5,1,4,5,4],
  [3,0,4,5,3,4,0,4]
];

const THEMES = [
  {
    tier:0, name:"시작과 탐사", bpm:78, tonic:60, scale:[0,2,4,5,7,9,11],
    titles:["첫 빛이 드는 공장","숲길의 원료","첫 번째 컨베이어","정돈된 광맥","차분한 시작"],
    motifs:[
      [0,null,2,4,null,3,2,null],[4,null,3,2,null,1,2,null],[0,2,null,4,5,null,4,2],
      [2,null,4,5,null,4,2,1],[5,null,4,2,0,null,1,2]
    ],
    progressions:PROGRESSIONS,
    voices:{keys:"piano",pad:"warmPad",lead:"softBell",pluck:"acousticPluck",bass:"softBass",accent:"glass",brush:"brush"}
  },
  {
    tier:1, name:"정밀 기계", bpm:80, tonic:55, scale:[0,2,4,6,7,9,11],
    titles:["기어가 맞물리는 오후","풍력의 선율","야금 연구실","정밀한 리듬","균형의 기계"],
    motifs:[
      [2,null,4,6,null,5,4,null],[6,null,5,4,null,2,4,null],[0,2,null,4,6,null,5,2],
      [4,null,6,5,null,4,2,1],[5,null,3,2,0,null,2,4]
    ],
    progressions:[[0,4,3,5,0,4,5,4],[0,2,5,4,0,3,4,5],[5,3,0,4,5,4,0,4],[1,4,0,5,1,3,4,4],[3,0,4,5,3,5,0,4]],
    voices:{keys:"electricPiano",pad:"airPad",lead:"softBell",pluck:"cleanPluck",bass:"softBass",accent:"glass",brush:"brush"}
  },
  {
    tier:2, name:"생체·화학 공정", bpm:82, tonic:62, scale:[0,2,3,5,7,9,10],
    titles:["생명의 온기","분자 정원","화학의 고요","고압의 숨결","새로운 물질"],
    motifs:[
      [0,null,3,5,null,4,3,null],[5,null,4,3,null,2,3,null],[0,2,null,3,5,null,4,2],
      [3,null,5,6,null,5,3,2],[6,null,5,3,0,null,2,3]
    ],
    progressions:[[0,3,5,4,0,3,4,5],[5,3,0,4,5,4,3,0],[0,4,5,3,0,5,3,4],[2,5,0,3,2,4,5,4],[3,0,4,5,3,5,4,0]],
    voices:{keys:"softPiano",pad:"warmPad",lead:"vibraphone",pluck:"woodPluck",bass:"softBass",accent:"glass",brush:"brush"}
  },
  {
    tier:3, name:"도로늄 공명", bpm:84, tonic:57, scale:[0,2,4,6,7,9,11],
    titles:["도로늄 공명","수정 주파수","공명실의 빛","푸른 파동","결정의 울림"],
    motifs:[
      [0,null,2,4,6,null,4,2],[6,null,4,2,null,1,2,4],[0,2,null,4,6,5,null,2],
      [2,null,4,6,null,5,4,1],[5,null,6,4,2,null,1,0]
    ],
    progressions:[[0,4,5,1,0,4,3,4],[5,3,0,4,5,1,4,0],[0,3,4,5,0,4,1,4],[1,4,0,5,1,3,4,0],[3,0,4,5,3,1,0,4]],
    voices:{keys:"electricPiano",pad:"luminousPad",lead:"glass",pluck:"crystalPluck",bass:"softBass",accent:"glass",brush:"brush"}
  },
  {
    tier:4, name:"결정 변환과 정제", bpm:86, tonic:64, scale:[0,2,4,5,7,9,11],
    titles:["변환의 빛","순도의 결정","유리빛 연구","빛의 분류","정제의 정원"],
    motifs:[
      [0,null,4,5,null,4,2,null],[4,null,5,4,null,2,0,2],[0,2,4,null,5,4,null,2],
      [5,null,4,2,null,0,2,4],[2,null,4,6,5,null,4,0]
    ],
    progressions:[[0,5,3,4,0,4,5,3],[5,3,0,4,5,0,3,4],[0,3,5,4,0,5,4,3],[1,4,0,5,1,4,3,4],[3,0,4,5,3,4,5,0]],
    voices:{keys:"softPiano",pad:"crystalPad",lead:"glass",pluck:"crystalPluck",bass:"softBass",accent:"glass",brush:"brush"}
  },
  {
    tier:5, name:"인피니티 퓨전", bpm:88, tonic:59, scale:[0,2,4,6,7,9,11],
    titles:["인피니티의 시작","무한의 물류","별빛 합성","순환하는 에너지","끝없는 공정"],
    motifs:[
      [0,null,2,4,6,null,5,4],[4,null,6,5,null,4,2,0],[0,2,null,4,6,4,null,2],
      [6,null,5,4,2,null,4,5],[5,null,4,2,0,null,2,4]
    ],
    progressions:[[0,4,5,3,0,5,4,3],[5,3,0,4,5,4,0,3],[0,3,4,5,0,4,5,1],[1,4,0,5,1,5,3,4],[3,0,4,5,3,4,1,0]],
    voices:{keys:"electricPiano",pad:"luminousPad",lead:"vibraphone",pluck:"cleanPluck",bass:"softBass",accent:"glass",brush:"brush"}
  },
  {
    tier:6, name:"무한 결정 구조", bpm:90, tonic:66, scale:[0,2,4,6,7,9,11],
    titles:["무한 결정 구조","별 사이의 파동","고요한 우주 결정","영원의 회전","빛의 궤도"],
    motifs:[
      [0,null,4,6,null,5,4,2],[6,null,5,4,null,2,0,4],[0,2,4,null,6,5,null,4],
      [4,null,6,5,4,null,2,0],[5,null,4,2,0,null,4,6]
    ],
    progressions:[[0,4,1,5,0,4,5,3],[5,3,0,4,5,1,4,0],[0,3,5,4,0,4,1,5],[1,4,0,5,1,3,5,4],[3,0,4,1,3,5,0,4]],
    voices:{keys:"electricPiano",pad:"crystalPad",lead:"glass",pluck:"harp",bass:"softBass",accent:"glass",brush:"brush"}
  },
  {
    tier:7, name:"행성 산업 통합", bpm:92, tonic:61, scale:[0,2,4,5,7,9,11],
    titles:["행성 산업의 아침","하나의 네트워크","푸른 행성","완성된 공장","끝없는 평온"],
    motifs:[
      [0,null,2,4,5,null,4,2],[4,null,5,4,null,2,0,2],[0,2,4,null,5,4,2,null],
      [5,null,4,2,0,null,2,4],[2,null,4,5,4,null,2,0]
    ],
    progressions:[[0,4,5,3,0,4,1,5],[5,3,0,4,5,4,1,0],[0,3,4,5,0,4,3,1],[1,4,0,5,1,3,4,0],[3,0,4,5,3,1,0,4]],
    voices:{keys:"piano",pad:"grandPad",lead:"glass",pluck:"harp",bass:"softBass",accent:"glass",brush:"brush"}
  }
];

const RESEARCH_TIERS = Object.freeze({
  survey:0,mining:0,logistics:0,
  mechanical:1,electricity:1,metallurgy:1,
  bio:2,chemistry:2,pressure:2,
  doronium:3,resonance:3,
  variant:4,purity:4,automation:4,
  fusion:5,relay:5,
  infinity:6,planet:7
});

export function resolveFactoryMusicTier(researchIds=[]) {
  const ids = researchIds instanceof Set ? researchIds : new Set(Array.isArray(researchIds) ? researchIds : []);
  let tier = 0;
  for (const id of ids) if (Object.prototype.hasOwnProperty.call(RESEARCH_TIERS,id)) tier = Math.max(tier,RESEARCH_TIERS[id]);
  return tier;
}

function scaleMidi(theme, degree, octave=0) {
  const index = ((degree % 7) + 7) % 7;
  const scaleOctave = Math.floor(degree / 7);
  return theme.tonic + theme.scale[index] + (scaleOctave + octave) * 12;
}

export function buildFactoryMusicTrack(tier=0,trackIndex=0) {
  const safeTier = Math.max(0,Math.min(7,Math.floor(Number(tier)||0)));
  const safeIndex = Math.max(0,Math.min(4,Math.floor(Number(trackIndex)||0)));
  const theme = THEMES[safeTier];
  const title = theme.titles[safeIndex];
  const progression = theme.progressions[safeIndex];
  const motif = theme.motifs[safeIndex];
  const beatSeconds = 60 / theme.bpm;
  const barCount = theme.bpm / 2;
  const events = [];
  const add = (bar,beat,voice,midi,duration,gain,pan=0) => {
    const at = (bar * 4 + beat) * beatSeconds;
    if (at >= FACTORY_MUSIC_TRACK_SECONDS) return;
    events.push({at,voice:theme.voices[voice]||voice,midi,duration:duration*beatSeconds,gain,pan});
  };
  for (let bar=0;bar<barCount;bar++) {
    const chordDegree = progression[bar % progression.length];
    const chord = [scaleMidi(theme,chordDegree,0),scaleMidi(theme,chordDegree+2,0),scaleMidi(theme,chordDegree+4,0)];
    const phraseShift = Math.floor(bar/4)%2;
    const section = Math.floor(bar / Math.max(1,barCount/4));
    const accent = section===2 ? 1.07 : 1;
    // Slow, warm chord bed; each voice has its own gentle attack and release.
    chord.forEach((note,index)=>add(bar,0,"pad",note,index===0?3.85:3.7,0.044*accent,(index-1)*0.18));
    // Four soft piano notes establish the harmony without creating a hard beat.
    for (let beat=0;beat<4;beat++) {
      const chordIndex=(beat+bar+safeIndex)%3;
      const note=chord[chordIndex]+12;
      add(bar,beat,"keys",note,0.72,0.068,((beat%2)?0.12:-0.12));
    }
    // Rounded bass notes on the first and third beats.
    add(bar,0,"bass",scaleMidi(theme,chordDegree,-1),1.55,0.095,-0.05);
    add(bar,2,"bass",scaleMidi(theme,chordDegree,-1),1.35,0.072,0.05);
    // Lightly plucked inner notes keep the texture moving like a calm conveyor.
    add(bar,1.5,"pluck",chord[(bar+safeIndex)%3]+12,0.58,0.042,-0.2);
    add(bar,3.5,"pluck",chord[(bar+safeIndex+1)%3]+12,0.48,0.034,0.2);
    // An original two-bar melody motif, varied subtly every four bars.
    for (let step=0;step<8;step++) {
      const motifIndex=(step+phraseShift)%motif.length;
      const degree=motif[motifIndex];
      if (degree===null || degree===undefined) continue;
      const octave=(bar%8===6||bar%8===7)?2:1;
      const velocity=(step===0?1.04:step===4?0.94:0.82)*accent;
      add(bar,step*0.5,"lead",scaleMidi(theme,degree,octave),step%2===0?0.7:0.56,0.048*velocity,(step-3.5)*0.035);
    }
    // Very restrained brushed texture: one soft breath every other bar.
    if (bar%2===1) add(bar,3.25,"brush",48,0.18,0.012,bar%4===1?-0.25:0.25);
    // Small crystalline accents appear at phrase boundaries, never as a loud hook.
    if (bar%8===7) add(bar,3,"accent",scaleMidi(theme,4,2),1.25,0.025,0.16);
  }
  events.sort((a,b)=>a.at-b.at || a.midi-b.midi);
  return Object.freeze({
    tier:safeTier,trackIndex:safeIndex,title,themeName:theme.name,bpm:theme.bpm,
    duration:FACTORY_MUSIC_TRACK_SECONDS,barCount,events:Object.freeze(events)
  });
}

export function buildAllFactoryMusicTracks() {
  return THEMES.flatMap(theme=>Array.from({length:FACTORY_MUSIC_TRACKS_PER_TIER},(_,index)=>buildFactoryMusicTrack(theme.tier,index)));
}

const VOICE_SHAPES = Object.freeze({
  piano:{type:"triangle",partial:2,partialGain:0.19,cutoff:3600,attack:0.012,decay:0.22,sustain:0.22,release:0.5},
  softPiano:{type:"triangle",partial:2.01,partialGain:0.13,cutoff:2900,attack:0.018,decay:0.34,sustain:0.18,release:0.62},
  electricPiano:{type:"sine",partial:2.72,partialGain:0.12,cutoff:4200,attack:0.018,decay:0.42,sustain:0.26,release:0.65},
  warmPad:{type:"sawtooth",partial:1.003,partialGain:0.42,cutoff:1500,attack:1.15,decay:0.45,sustain:0.68,release:1.65,pad:true},
  airPad:{type:"sawtooth",partial:1.006,partialGain:0.36,cutoff:1850,attack:1.3,decay:0.48,sustain:0.64,release:1.7,pad:true},
  luminousPad:{type:"sawtooth",partial:1.008,partialGain:0.3,cutoff:2100,attack:1.4,decay:0.5,sustain:0.62,release:1.8,pad:true},
  crystalPad:{type:"sine",partial:2.01,partialGain:0.26,cutoff:3000,attack:1.3,decay:0.65,sustain:0.58,release:1.9,pad:true},
  grandPad:{type:"triangle",partial:2.01,partialGain:0.22,cutoff:2600,attack:1.5,decay:0.7,sustain:0.65,release:2,pad:true},
  softBell:{type:"sine",partial:2.73,partialGain:0.22,cutoff:5200,attack:0.006,decay:0.5,sustain:0.07,release:0.72},
  vibraphone:{type:"sine",partial:3.01,partialGain:0.18,cutoff:5800,attack:0.008,decay:0.72,sustain:0.06,release:0.95},
  glass:{type:"sine",partial:3.18,partialGain:0.25,cutoff:7200,attack:0.004,decay:1.15,sustain:0.025,release:1.25},
  acousticPluck:{type:"triangle",partial:2.01,partialGain:0.16,cutoff:2800,attack:0.008,decay:0.24,sustain:0.035,release:0.28},
  cleanPluck:{type:"triangle",partial:2.4,partialGain:0.12,cutoff:3400,attack:0.009,decay:0.3,sustain:0.04,release:0.34},
  woodPluck:{type:"triangle",partial:3.01,partialGain:0.12,cutoff:2500,attack:0.006,decay:0.26,sustain:0.03,release:0.3},
  crystalPluck:{type:"sine",partial:2.72,partialGain:0.2,cutoff:6200,attack:0.005,decay:0.45,sustain:0.025,release:0.5},
  harp:{type:"triangle",partial:2.98,partialGain:0.14,cutoff:5000,attack:0.006,decay:0.52,sustain:0.025,release:0.58},
  softBass:{type:"sine",partial:2,partialGain:0.08,cutoff:520,attack:0.028,decay:0.2,sustain:0.45,release:0.36}
});

export function createFactoryMusicController(options={}) {
  const storageKey="doronium_factory_music_preferences_v1";
  const loadPrefs=()=>{
    try {
      const value=JSON.parse(globalThis.localStorage?.getItem(storageKey)||"null");
      return {enabled:value?.enabled!==false,volume:Math.max(0,Math.min(1,Number(value?.volume??0.62)))};
    } catch { return {enabled:true,volume:0.62}; }
  };
  const prefs=loadPrefs();
  const state={enabled:prefs.enabled,volume:prefs.volume,tier:0,trackIndex:0,started:false,supported:true,contextState:"uninitialized"};
  let context=null,master=null,compressor=null,reverb=null,reverbReturn=null,delay=null,delayReturn=null,noiseBuffer=null,timer=null;
  let decks=[];
  const onStateChange=typeof options.onStateChange==="function"?options.onStateChange:()=>{};
  const persist=()=>{try{globalThis.localStorage?.setItem(storageKey,JSON.stringify({enabled:state.enabled,volume:state.volume}))}catch{}};
  const notify=()=>{state.contextState=context?.state||"uninitialized";onStateChange({...state});};
  const ramp=(param,value,when,duration=0.25)=>{
    try{
      if(typeof param.cancelAndHoldAtTime==="function")param.cancelAndHoldAtTime(when);
      else{param.cancelScheduledValues(when);param.setValueAtTime(Math.max(0.0001,param.value||0.0001),when)}
      if(duration>0)param.linearRampToValueAtTime(Math.max(0.0001,value),when+duration);
      else param.setValueAtTime(Math.max(0.0001,value),when);
    }catch{}
  };
  function ensureAudio() {
    if(context)return true;
    const AudioContextType=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!AudioContextType){state.supported=false;notify();return false;}
    try {
      context=new AudioContextType({latencyHint:"playback"});
      master=context.createGain();master.gain.value=0.0001;
      compressor=context.createDynamicsCompressor();
      compressor.threshold.value=-20;compressor.knee.value=18;compressor.ratio.value=2.4;compressor.attack.value=0.018;compressor.release.value=0.32;
      master.connect(compressor);compressor.connect(context.destination);
      const length=Math.floor(context.sampleRate*2.6),impulse=context.createBuffer(2,length,context.sampleRate);
      for(let channel=0;channel<2;channel++){
        const data=impulse.getChannelData(channel);
        let seed=0x51f15e+channel*971;
        for(let i=0;i<length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=(seed/4294967296)*2-1;data[i]=noise*Math.pow(1-i/length,2.7)*0.34}
      }
      reverb=context.createConvolver();reverb.buffer=impulse;
      reverbReturn=context.createGain();reverbReturn.gain.value=0.14;reverb.connect(reverbReturn);reverbReturn.connect(compressor);
      delay=context.createDelay(1);delay.delayTime.value=0.285;
      const feedback=context.createGain();feedback.gain.value=0.17;
      const delayFilter=context.createBiquadFilter();delayFilter.type="lowpass";delayFilter.frequency.value=3900;
      delay.connect(delayFilter);delayFilter.connect(feedback);feedback.connect(delay);
      delayReturn=context.createGain();delayReturn.gain.value=0.055;delayFilter.connect(delayReturn);delayReturn.connect(compressor);
      noiseBuffer=context.createBuffer(1,Math.ceil(context.sampleRate*0.22),context.sampleRate);
      let noiseSeed=0x2a91;
      const noise=noiseBuffer.getChannelData(0);
      for(let i=0;i<noise.length;i++){noiseSeed=(Math.imul(noiseSeed,1103515245)+12345)>>>0;noise[i]=(noiseSeed/4294967296)*2-1}
      context.addEventListener?.("statechange",notify);
      notify();
      return true;
    } catch(error) {
      state.supported=false;
      console.warn("Dororium music audio initialization failed",error);
      notify();return false;
    }
  }
  function makeDeckBus() {
    const bus=context.createGain();bus.gain.value=0.0001;
    bus.connect(master);
    const reverbSend=context.createGain();reverbSend.gain.value=0.19;bus.connect(reverbSend);reverbSend.connect(reverb);
    const delaySend=context.createGain();delaySend.gain.value=0.10;bus.connect(delaySend);delaySend.connect(delay);
    return bus;
  }
  function applyMaster(target=state.enabled?state.volume:0,duration=0.4) {
    if(!master||!context)return;
    ramp(master.gain,target,context.currentTime,duration);
  }
  function fadeDeck(deck,when,duration,target=0) {
    if(!deck)return;
    const startAt=Math.max(context.currentTime,when);
    ramp(deck.bus.gain,target,startAt,duration);
    deck.cutoffAt=startAt+duration;
    deck.retireAt=startAt+duration+2.2;
  }
  function spawnDeck(tier,trackIndex,startAt,fadeSeconds=FACTORY_MUSIC_CROSSFADE_SECONDS) {
    const score=buildFactoryMusicTrack(tier,trackIndex);
    const deck={tier,trackIndex,score,startAt,bus:makeDeckBus(),cursor:0,nextScheduled:false,cutoffAt:Infinity,retireAt:null};
    decks.push(deck);
    deck.bus.gain.setValueAtTime(0.0001,Math.max(context.currentTime,startAt));
    ramp(deck.bus.gain,1,Math.max(context.currentTime,startAt),fadeSeconds);
    state.tier=tier;state.trackIndex=trackIndex;notify();
    return deck;
  }
  function scheduleTone(deck,event,when) {
    const shape=VOICE_SHAPES[event.voice];
    if(event.voice==="brush"){
      const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain(),pan=context.createStereoPanner?.();
      source.buffer=noiseBuffer;filter.type="bandpass";filter.frequency.value=4300;filter.Q.value=0.55;
      gain.gain.setValueAtTime(0.0001,when);gain.gain.linearRampToValueAtTime(event.gain,when+0.025);gain.gain.exponentialRampToValueAtTime(0.0001,when+0.19);
      source.connect(filter);filter.connect(gain);
      if(pan){pan.pan.value=event.pan;gain.connect(pan);pan.connect(deck.bus)}else gain.connect(deck.bus);
      source.onended=()=>{for(const node of [source,filter,gain,pan]){try{node?.disconnect()}catch{}}};
      source.start(when);source.stop(when+0.22);return;
    }
    if(!shape)return;
    const frequency=440*Math.pow(2,(event.midi-69)/12);
    const filter=context.createBiquadFilter();filter.type="lowpass";filter.frequency.setValueAtTime(shape.cutoff,when);filter.Q.value=0.36;
    const envelope=context.createGain();
    const peak=Math.max(0.0001,event.gain);
    const end=when+Math.max(0.12,event.duration);
    const attack=shape.attack;
    const decayAt=when+attack+shape.decay;
    envelope.gain.setValueAtTime(0.0001,when);
    envelope.gain.linearRampToValueAtTime(peak,when+attack);
    envelope.gain.setTargetAtTime(Math.max(0.0001,peak*shape.sustain),decayAt,Math.max(0.025,shape.decay*0.32));
    envelope.gain.setTargetAtTime(0.0001,end,Math.max(0.08,shape.release*0.32));
    const oscillators=[];
    const osc=context.createOscillator();osc.type=shape.type;osc.frequency.setValueAtTime(frequency,when);
    osc.connect(filter);oscillators.push(osc);osc.start(when);osc.stop(end+shape.release*5);
    const partial=context.createOscillator();partial.type="sine";partial.frequency.setValueAtTime(frequency*shape.partial,when);
    const partialGain=context.createGain();partialGain.gain.value=shape.partialGain;
    partial.connect(partialGain);partialGain.connect(filter);oscillators.push(partial);partial.start(when);partial.stop(end+shape.release*5);
    let detunedGain=null;
    if(shape.pad){
      const detuned=context.createOscillator();detuned.type="sawtooth";detuned.frequency.setValueAtTime(frequency,when);detuned.detune.value=-6;
      detunedGain=context.createGain();detunedGain.gain.value=0.25;detuned.connect(detunedGain);detunedGain.connect(filter);oscillators.push(detuned);detuned.start(when);detuned.stop(end+shape.release*5);
    }
    const pan=context.createStereoPanner?.();
    filter.connect(envelope);
    if(pan){pan.pan.setValueAtTime(event.pan,when);envelope.connect(pan);pan.connect(deck.bus)}else envelope.connect(deck.bus);
    osc.onended=()=>{for(const node of [...oscillators,partialGain,detunedGain,filter,envelope,pan]){try{node?.disconnect()}catch{}}};
  }
  function scheduleDeck(deck,now) {
    const until=now+1.15,scoreEnd=deck.startAt+deck.score.duration;
    while(deck.cursor<deck.score.events.length){
      const event=deck.score.events[deck.cursor];
      const when=deck.startAt+event.at;
      if(when>until)break;
      deck.cursor++;
      if(when<now-0.06||when>=scoreEnd||when>=deck.cutoffAt)continue;
      try{scheduleTone(deck,event,when)}catch(error){console.warn("Doronium music note scheduling skipped",error)}
    }
  }
  function update() {
    if(!context||context.state!=="running")return;
    const now=context.currentTime;
    for(const deck of [...decks]){
      if(!deck.nextScheduled && now>=deck.startAt+deck.score.duration-FACTORY_MUSIC_CROSSFADE_SECONDS){
        deck.nextScheduled=true;
        const due=deck.startAt+deck.score.duration-FACTORY_MUSIC_CROSSFADE_SECONDS;
        const transitionAt=Math.max(now+0.06,due);
        fadeDeck(deck,transitionAt,FACTORY_MUSIC_CROSSFADE_SECONDS,0);
        spawnDeck(deck.tier,(deck.trackIndex+1)%FACTORY_MUSIC_TRACKS_PER_TIER,transitionAt,FACTORY_MUSIC_CROSSFADE_SECONDS);
      }
      scheduleDeck(deck,now);
      if(deck.retireAt&&now>=deck.retireAt){
        try{deck.bus.disconnect()}catch{}
        decks=decks.filter(item=>item!==deck);
      }
    }
  }
  function ensureTicker() { if(timer===null)timer=setInterval(update,100); }
  async function resumeContext() {
    if(!ensureAudio())return false;
    try{if(context.state!=="running")await context.resume();applyMaster(state.volume,0.8);return context.state==="running"}catch(error){console.warn("Dororium music resume blocked",error);return false}
  }
  function start(tier=state.tier) {
    state.started=true;
    state.tier=Math.max(0,Math.min(7,Math.floor(Number(tier)||0)));
    if(!state.enabled){notify();return false}
    if(!ensureAudio())return false;
    resumeContext().then(ready=>{
      if(!ready||!state.started||!state.enabled)return;
      if(timer!==null){clearInterval(timer);timer=null}
      for(const deck of [...decks]){try{deck.bus.disconnect()}catch{}}
      decks=[];
      spawnDeck(state.tier,0,context.currentTime+0.08,FACTORY_MUSIC_CROSSFADE_SECONDS);
      ensureTicker();notify();
    });
    return true;
  }
  function setTier(tier) {
    const next=Math.max(0,Math.min(7,Math.floor(Number(tier)||0)));
    if(next===state.tier)return false;
    state.tier=next;
    if(state.started&&state.enabled&&ensureAudio()){
      resumeContext().then(ready=>{
        if(!ready||!state.started||!state.enabled)return;
        const now=context.currentTime+0.06;
        for(const deck of [...decks])fadeDeck(deck,now,FACTORY_MUSIC_CROSSFADE_SECONDS,0);
        spawnDeck(next,0,now,FACTORY_MUSIC_CROSSFADE_SECONDS);
        ensureTicker();
      });
    }else notify();
    return true;
  }
  function setEnabled(enabled) {
    state.enabled=!!enabled;persist();
    if(!state.enabled){
      if(master&&context)applyMaster(0,0.45);
      for(const deck of [...decks]){try{deck.bus.disconnect()}catch{}}
      decks=[];
      if(timer!==null){clearInterval(timer);timer=null}
      notify();return false;
    }
    if(state.started)start(state.tier);else notify();
    return true;
  }
  function setVolume(volume) {
    state.volume=Math.max(0,Math.min(1,Number(volume)||0));persist();
    if(context&&master)applyMaster(state.enabled?state.volume:0,0.18);
    notify();return state.volume;
  }
  function stop() {
    state.started=false;
    if(master&&context)applyMaster(0,0.65);
    for(const deck of [...decks])fadeDeck(deck,context?.currentTime||0,0.55,0);
    if(timer!==null){clearInterval(timer);timer=null}
    notify();
  }
  function destroy() {
    stop();
    try{context?.close()}catch{}
    context=null;master=null;decks=[];
  }
  if(typeof document!=="undefined"){
    document.addEventListener("visibilitychange",()=>{
      if(!context||!state.started||!state.enabled)return;
      if(document.hidden&&context.state==="running")context.suspend().catch(()=>{});
      else if(!document.hidden&&context.state!=="running")context.resume().catch(()=>{});
    });
  }
  return Object.freeze({
    start,stop,setTier,setEnabled,setVolume,destroy,
    getState:()=>({...state,activeDecks:decks.length}),
    getTrack:(tier=state.tier,index=state.trackIndex)=>buildFactoryMusicTrack(tier,index)
  });
}

export const FACTORY_MUSIC_THEMES = Object.freeze(THEMES.map(theme=>Object.freeze({
  tier:theme.tier,name:theme.name,bpm:theme.bpm,titles:Object.freeze([...theme.titles])
})));
