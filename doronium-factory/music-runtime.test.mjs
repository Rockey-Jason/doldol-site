import test from "node:test";
import assert from "node:assert/strict";
import {
  FACTORY_MUSIC_CROSSFADE_SECONDS,
  FACTORY_MUSIC_TRACK_SECONDS,
  FACTORY_MUSIC_TRACKS_PER_TIER,
  FACTORY_MUSIC_THEMES,
  buildAllFactoryMusicTracks,
  buildFactoryMusicTrack,
  resolveFactoryMusicTier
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
