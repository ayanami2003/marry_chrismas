export function random(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}
export function paintSky(canvas,w,h){
 const r=random(1903), tau=2*Math.PI, d=Math.min(devicePixelRatio,2300/w,1710/h);
 canvas.width=w*d;canvas.height=h*d;
 const ctx=canvas.getContext('2d');ctx.scale(d,d);
 const off=document.createElement('canvas'), H=off.height=540,W=off.width=Math.ceil(H*w/h),g=off.getContext('2d'), data=g.createImageData(W,H),p=data.data;
 const noise=Float32Array.from({length:65536},r),lerp=(a,b,k)=>a+(b-a)*k;
 function n(x,y){
 let X=Math.floor(x),Y=Math.floor(y);x-=X;y-=Y;x=x*x*(3-2*x);y=y*y*(3-2*y);
 let i=(X+Y*256)&65535;
 return lerp(lerp(noise[i],noise[i+1&65535],x),lerp(noise[i+256&65535],noise[i+257&65535],x),y)}
 function fbm(x,y){let a=.54,b=0;for(let j=0;j<7;j++){b+=a*n(x,y);a*=.52;let t=x;x=1.75*x-1.13*y;y=1.13*t+1.75*y}return b}
 for(let i=0;i<W;i++){
 const x=(i-W/2)/H,dx=i/W-.5;
 for(let j=0;j<H;j++){
 let y=j/H,k=(j*W+i)*4,v=.727-y,sea=v<0;
 let a=fbm(x*3+9,Math.abs(v)*3+6),b=fbm(x*4+a,Math.abs(v)*5+a),t=Math.exp(-Math.abs(v)*6-1.6*dx*dx);
 let mist=(a*.6+b*.5)**3*1.6*Math.exp(-6*(y-.43+dx*.38+.18*Math.sin(x*5))**2);
 let val=t*(.56+b)+mist+.22*Math.exp(-x*x*10-(y-.35)**2*8);
 let beam=Math.exp(-x*x*8)*t;
 if(sea){let s=n(x*24,j*.8)*n(x*7,j*2),shine=s**3*5*Math.exp(-x*x*33);val*=.23+s*.52;beam=.2*beam+shine}
 p[k]=2+val*11+beam*52;p[k+1]=6+val*35+beam*41;p[k+2]=18+val*68+beam*23;p[k+3]=255
 }}
 g.putImageData(data,0,0);ctx.drawImage(off,0,0,w,h)
 function light(x,y,s,c){let a=ctx.createRadialGradient(x,y,0,x,y,s);a.addColorStop(0,c);a.addColorStop(1,'transparent');ctx.fillStyle=a;ctx.fillRect(x-s,y-s,s*2,s*2)}
 ctx.globalCompositeOperation='lighter'
 for(let j=0;j<w*h/710;j++){
 let x=r()*w,y=r()*h*.709,s=.2+r()**6*1.2;
 ctx.fillStyle=r()<.8?'#ccdfff':'#ffd891';ctx.globalAlpha=.14+r()*.72;ctx.beginPath();ctx.arc(x,y,s,0,tau);ctx.fill();
 if(s>1){light(x,y,s*7,'#609dff66');if(r()<.23){ctx.fillRect(x-.4,y-4*s,.8,8*s);ctx.fillRect(x-3*s,y-.4,6*s,.8)}}
 }
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
 for(let k=0;k<4;k++){
 const base=h*(.707+.009*k),grad=ctx.createLinearGradient(0,h*.52,0,base)
 grad.addColorStop(0,['#41649b','#182f58','#0c2044','#060f27'][k]);grad.addColorStop(1,['#284771','#142c51','#091932','#050d20'][k]);
 for(let i=0;i<w+1;i++){
 let x=i/w-.5,height=(.02+Math.abs(x)**1.3*(.49-.087*k))*(.22+fbm(i/h*5,k*13.2))**1.6*h,y=base-height;
 ctx.fillStyle=grad;ctx.fillRect(i,y,1.1,base-y);
 if(k<2){ctx.fillStyle='#9ecfff33';ctx.fillRect(i,y,1,height*(.035+.13*n(i*.06,k*6)));continue}
 if(r()<.44){
 let a=(r()**2+.12)*h*(.017+.13*Math.abs(x))*(k===3?1.65:.65);
 ctx.beginPath();ctx.moveTo(i,y-a);for(let sign of [-1,1]){for(let l=0;l<=20;l++){ctx.lineTo(i+sign*a*l*(.003+r()*.008),y-a+a*l*.054)}ctx.lineTo(i,y);ctx.lineTo(i,y-a)}ctx.fill()
 }
 }
 }
 ctx.globalCompositeOperation='lighter'
 for(let j=0;j<500;j++){
 let x=r()*w,y=h*(.734+r()**3*.012);ctx.globalAlpha=r()*.8;
 if(n(x/h*14,11)<.61)continue;
 light(x,y,6,'#ff903c88');ctx.fillStyle='#ffd395';ctx.fillRect(x,y,1.6,1.6);
 for(let l=0;l<8;l++){ctx.globalAlpha=r()*.32;ctx.fillRect(x+(r()-.5)*9,y+r()*.046*h,1+4*r(),.7)}
 }
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 let vignette=ctx.createRadialGradient(w*.5,h*.44,h*.2,w*.5,h*.44,Math.hypot(w,h)*.53);
 vignette.addColorStop(0,'transparent');vignette.addColorStop(1,'#00041399');ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
}
