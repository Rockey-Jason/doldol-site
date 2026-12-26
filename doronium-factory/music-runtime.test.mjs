import test from "node:test";
import assert from "node:assert/strict";
import {
  FACTORY_MUSIC_CROSSFADE_SECONDS,
  FACTORY_MUSIC_TRACK_SECONDS,
  FACTORY_MUSIC_TRACKS_PER_TIER,
  FACTORY_MUSIC_THEMES,
  buildAllFactoryMusicTracks,
  buildFactoryMusicTrack,
  resolveFactoryMusicTier,
  createFactoryMusicController
} from "./music-runtime.js";

test("the eight research tiers resolve from the canonical research IDs",()=>{
  assert.equal(resolveFactoryMusicTier([]),0);
  assert.equal(resolveFactoryMusicTier(["survey","mining","logistics"]),0);
  assert.equal(resolveFactoryMusicTier(["survey","mechanical"]),1);
  assert.equal(resolveFactoryMusicTier(["bio","pressure"]),2);
  assert.equal(resolveFactoryMusicTier(["doronium","resonance"]),3);
  assert.equal(resolveFactoryMusicTier(["variant","purity","automation"]),4);
  assert.equal(resolveFactoryMusicTier(["fusion","relay"]),5);
  assert.equal(resolveFactoryMusicTier(["infinity"]),6);
  assert.equal(resolveFactoryMusicTier(["planet"]),7);
  assert.equal(resolveFactoryMusicTier(new Set(["survey","metallurgy"])),1);
});

test("each technology tier has five named compositions",()=>{
  assert.equal(FACTORY_MUSIC_THEMES.length,8);
  for(const theme of FACTORY_MUSIC_THEMES){
    assert.equal(theme.titles.length,FACTORY_MUSIC_TRACKS_PER_TIER);
    assert.equal(new Set(theme.titles).size,FACTORY_MUSIC_TRACKS_PER_TIER);
  }
});

test("all 40 original tracks are two-minute score-driven compositions",()=>{
  const tracks=buildAllFactoryMusicTracks();
  assert.equal(tracks.length,40);
  for(const track of tracks){
    assert.equal(track.duration,FACTORY_MUSIC_TRACK_SECONDS);
    assert.equal(track.barCount*4*60/track.bpm,FACTORY_MUSIC_TRACK_SECONDS);
    assert.ok(track.events.length>=500,track.title+" should contain a complete multilayer arrangement");
    assert.ok(track.events.every(event=>event.at>=0&&event.at<track.duration));
    assert.ok(track.events.every(event=>event.gain>0&&event.duration>0));
    assert.ok(track.events.every((event,index)=>index===0||event.at>=track.events[index-1].at));
  }
  assert.equal(new Set(tracks.map(track=>track.title)).size,40);
});

test("all track palettes resolve to supported synthesizer voices",()=>{
  const supported=new Set(["piano","softPiano","electricPiano","warmPad","airPad","luminousPad","crystalPad","grandPad","softBell","vibraphone","glass","acousticPluck","cleanPluck","woodPluck","crystalPluck","harp","softBass","brush"]);
  for(const track of buildAllFactoryMusicTracks()){
    for(const event of track.events)assert.ok(supported.has(event.voice),track.title+" uses "+event.voice);
  }
});

test("track changes are designed to overlap for a smooth handoff",()=>{
  assert.ok(FACTORY_MUSIC_CROSSFADE_SECONDS>=5);
  assert.ok(FACTORY_MUSIC_CROSSFADE_SECONDS<FACTORY_MUSIC_TRACK_SECONDS/4);
  assert.ok(FACTORY_MUSIC_THEMES.every(theme=>theme.bpm%2===0));
});

test("background music is always enabled and legacy off preferences are ignored",()=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  let persisted="";
  try{
    Object.defineProperty(globalThis,"localStorage",{configurable:true,writable:true,value:{
      getItem(key){
        assert.equal(key,"doronium_factory_music_preferences_v1");
        return JSON.stringify({enabled:false,volume:0.37});
      },
      setItem(key,value){persisted=value;}
    }});
    const controller=createFactoryMusicController();
    assert.equal(controller.getState().volume,0.37,"The existing music volume preference must be preserved");
    assert.equal("enabled" in controller.getState(),false,"Playback must not expose an off state");
    assert.equal(controller.setEnabled,undefined,"The player must not expose a music on/off API");
    assert.equal(controller.setVolume(0),0.05,"The always-on soundtrack must keep an audible minimum volume");
    assert.deepEqual(JSON.parse(persisted),{volume:0.05},"The 5% minimum must be persisted without an enabled flag");
    assert.equal(controller.setVolume(0.22),0.22,"The music volume must remain adjustable");
    assert.deepEqual(JSON.parse(persisted),{volume:0.22},"Only the volume may be persisted; a legacy disabled flag must not return");
    controller.destroy();
  }finally{
    if(previous)Object.defineProperty(globalThis,"localStorage",previous);
    else delete globalThis.localStorage;
  }
});
