import {expect,test,vi} from 'vitest';
import {creature,landscape} from '../src/art';
import {setMusic} from '../src/audio';

test('backgrounds identify the destination and unknown illustrations fall back',()=>{
 expect(landscape('missing')).toContain('#183f57');
 for(const [theme,color] of [['orchard','#7cad85'],['kiln','#8bbfd2'],['dusk','#bd8795'],['heart','#7da7c2']])
  expect(landscape(theme)).toContain(color);
 const unknown=creature('unlisted','#ababab');
 expect(unknown).toContain('aria-label="unlisted creature"');
 expect(unknown).toContain('#c9f3e5');
});

test('music starts once, advances notes, and suspends cleanly',()=>{
 const tones:number[]=[],state={current:'suspended'}, calls={resume:0,suspend:0};
 const callback:{run?:()=>void}={};
 class Audio {
  currentTime=1;
  destination={};
  get state(){return state.current;}
  resume(){calls.resume++;state.current='running';}
  suspend(){calls.suspend++;state.current='suspended';}
  createOscillator(){
   return {frequency:{value:0},connect(){},start(){tones.push(this.frequency.value);},stop(){}};
  }
  createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};}
 }
 const stop=vi.fn();
 const start=vi.fn((fn:()=>void)=>{callback.run=fn;return 42;});
 vi.stubGlobal('window',{setInterval:start,clearInterval:stop});
 vi.stubGlobal('AudioContext',Audio);
 try{
  setMusic(false);
  expect(stop).not.toHaveBeenCalled();
  setMusic(true);
  expect(tones).toEqual([146.83]);
  setMusic(true);
  expect(start).toHaveBeenCalledTimes(1);
  callback.run!();
  expect(tones).toEqual([146.83,220]);
  state.current='suspended';
  callback.run!();
  expect(tones).toHaveLength(2);
  setMusic(false);
  expect(stop).toHaveBeenCalledWith(42);
  expect(calls).toEqual({resume:2,suspend:1});
 }finally{vi.unstubAllGlobals();}
});
