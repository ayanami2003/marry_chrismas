// Browser-synthesized music box, traditional carol
let context,output,next,index=0
const phrase="G4:2 C5:2 C5 D5 C5 B4 A4:2 A4:2 A4:2 D5:2 D5 E5 D5 C5 B4:2 G4:2 G4:2 E5:2 E5 F5 E5 D5 C5:2 A4:2 G4 G4 A4:2 D5:2 B4:2 C5:4 G4:2 C5:2 C5:2 C5:2 B4:4 B4:2 C5:2 B4:2 A4:2 G4:4 D5:2 E5:2 D5 D5 C5 C5 G5:2 G4:2 G4 G4 A4:2 D5:2 B4:2 C5:6".split(' ')
function ring(hz,when,gain,duration){
 const osc=context.createOscillator(),amp=context.createGain()
 osc.frequency.value=hz;osc.connect(amp);amp.connect(output)
 amp.gain.setValueAtTime(0,when);amp.gain.linearRampToValueAtTime(gain,when+.018)
 amp.gain.exponentialRampToValueAtTime(.00001,when+duration)
 osc.start(when);osc.stop(when+duration+.02)
}
function play(){
 if(context.state!=='running')return
 if(next<context.currentTime)next=context.currentTime+.02
 while(next<context.currentTime+.4){
 let [note,length=1]=phrase[index].split(':'),hz=440*2**((12*(+note[1]-4)+({C:-9,D:-7,E:-5,F:-4,G:-2,A:0,B:2})[note[0]])/12)
 ring(hz,next,.084,2.2);ring(hz*2.003,next,.023,1.7);ring(hz*3.98,next,.011,.7)
 if(length>1)ring(hz/2,next,.046,2.6)
 index=(index+1)%phrase.length;next+=length*.225
 }
}
export async function music(on){
 if(!context){
 context=new AudioContext();output=context.createGain();output.connect(context.destination);output.gain.value=.82
 next=context.currentTime;setInterval(play,160)
 }
 if(on){await context.resume();play()}else await context.suspend()
}
