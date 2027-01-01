// The last seconds of a video: one lamp for each place where the channel is, a button that gets pressed, and the channel's name.
// Everything is drawn here. `at` are the seconds at which each place is said.
const TAU = Math.PI * 2; let g, ON = [];
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ez=x=>{x=cl(x);return x*x*(3-2*x)},back=x=>{x=cl(x);const k=1.9;return 1+(k+1)*(x-1)**3+k*(x-1)**2},mix=(a,b,k)=>a+(b-a)*k,rnd=n=>{const v=Math.sin(n*127.1+311.7)*43758.5;return v-Math.floor(v)};
const rad=(x,y,r,a,sy=1)=>{g.save();g.translate(x,y);g.scale(1,sy);const q=g.createRadialGradient(0,0,0,0,0,r);a.forEach(([k,v])=>q.addColorStop(k,v));g.fillStyle=q;g.fillRect(-r,-r,2*r,2*r);g.restore()};
const txt=(s,x,y,size,o={})=>{g.save();g.font=`${o.w||800} ${size}px ${o.f==='T'?'"Atma"':'"Anek Bangla"'}, "Hind Siliguri", sans-serif`;g.textAlign=o.al||'center';g.lineJoin='round';if(o.edge!==0){g.strokeStyle=o.edge||'rgba(16,6,30,.9)';g.lineWidth=size*(o.lw||.16);g.strokeText(s,x,y)}g.fillStyle=o.c||'#fff';g.fillText(s,x,y);const w=g.measureText(s).width;g.restore();return w};
const ICON={yt(h){g.beginPath();g.roundRect(3,7,34,26,8);g.fill();g.fillStyle=h;g.fill(new Path2D('M16 14l11 6-11 6z'))},fb(h){g.beginPath();g.roundRect(5,5,30,30,8);g.fill();g.fillStyle=h;g.fill(new Path2D('M21.5 35V22.5h4.3l.7-4.7h-5v-2.6c0-1.5.8-2.3 2.4-2.3h2.7V8.8c-.8-.1-2-.2-3.3-.2-4 0-6.5 2.3-6.5 6.3v2.9h-4.3v4.7h4.3V35z'))},ig(){g.lineWidth=3.6;g.beginPath();g.roundRect(6,6,28,28,8);g.stroke();g.beginPath();g.arc(20,20,6.5,0,TAU);g.stroke();g.beginPath();g.arc(28,12,2.2,0,TAU);g.fill()},tt(){g.fill(new Path2D('M17 6h6c.6 5 3.6 7.6 8 8v6c-3 0-5.7-1-8-2.6V27a9 9 0 1 1-9-9l1.5.1v6.2A3 3 0 1 0 17 27z'))}};
const icon=(k,x,y,s,col,hole)=>{g.save();g.translate(x-s/2,y-s/2);g.scale(s/40,s/40);g.fillStyle=g.strokeStyle=col;ICON[k](hole);g.restore()};
let WHO=[];
let body,ribs;const shapes=()=>{body||=new Path2D('M44 0C2 17 2 109 44 126H76C118 109 118 17 76 0Z');ribs||=new Path2D('M22 26H98M14 45H106M12 63H108M14 81H106M22 100H98M44 0C20 23 20 103 44 126M60 0V126M76 0C100 23 100 103 76 126');};
function lantern(i,x,y,s,top,t){const on=ON[i]-.05,k=ez((t-on)/.45),pop=1+.13*Math.sin(cl((t-on)/.5)*Math.PI),sw=Math.sin(t*1.25+i*1.7)*.035+(t>on?Math.sin((t-on)*6)*.09*Math.exp(-(t-on)*1.5):0),fl=.93+.07*Math.sin(t*11+i*3)*Math.sin(t*7.3+i);
  g.save();g.translate(x,top);g.rotate(sw);g.strokeStyle='#8E6B3A';g.lineWidth=3*s;g.beginPath();g.moveTo(0,0);g.lineTo(0,y-top-13*s);g.stroke();g.translate(0,y-top);
  if(k>0){g.save();g.globalCompositeOperation='screen';rad(0,63*s,330*s*pop,[[0,`rgba(255,196,96,${.62*k*fl})`],[.35,`rgba(255,150,50,${.24*k*fl})`],[1,'rgba(255,120,30,0)']]);g.restore()}
  g.scale(s*pop,s*pop);g.translate(-60,0);g.fillStyle=k>.5?'#8A5A22':'#3A2A3A';g.beginPath();g.roundRect(44,-13,32,13,3);g.roundRect(44,126,32,13,3);g.fill();
  const q=g.createRadialGradient(60,63,6,60,63,70);const m=(a,b)=>`rgb(${a.map((v,j)=>Math.round(mix(v,b[j],k))).join()})`;q.addColorStop(0,m([74,62,92],[255,244,200]));q.addColorStop(.6,m([58,47,78],[250,206,118]));q.addColorStop(1,m([40,31,60],[214,138,54]));g.fillStyle=q;g.fill(body);g.strokeStyle=k>.5?'rgba(150,92,34,.75)':'rgba(24,16,40,.8)';g.lineWidth=2.4;g.stroke(ribs);
  g.strokeStyle=k>.5?'#E9B65E':'#4A3A50';g.lineWidth=2.4;for(const a of[-9,0,9]){g.beginPath();g.moveTo(60+a,139);g.lineTo(60+a+Math.sin(t*2+a)*2,166);g.stroke()}
  // the sign on the paper
  g.fillStyle=k>.5?'rgba(255,250,232,.96)':'rgba(30,20,48,.85)';g.beginPath();g.arc(60,63,29,0,TAU);g.fill();icon(WHO[i][0],60,63,40,k>.5?WHO[i][4]:'#6C5D88',k>.5?'#fff':'#1E1430');g.restore();return k}
function label(i,x,y,s,t){const on=ON[i]-.05,k=back((t-on-.12)/.45),a=cl((t-on-.12)/.25);if(a<=0)return;g.save();g.globalAlpha=a;g.translate(x,y);g.scale(k,k);
  txt(WHO[i][1],0,0,50*s,{c:'#FFE6A8'});const L=/^@/.test(WHO[i][2]);txt(WHO[i][2],0,43*s,35*s,{c:'#F1E6FF',w:600,f:'A',lw:.2});
  const press=i?ez((t-on-.55)/.12)*(1-ez((t-on-.7)/.2)):ez((t-on-.35)/.12)*(1-ez((t-on-.52)/.2)),done=t>on+(i?.62:.44),w=(i?150:262)*s,h=60*s;g.translate(0,94*s);g.scale(1-.09*press,1-.09*press);g.fillStyle=done?'#F0BD62':WHO[i][4];g.shadowColor='rgba(0,0,0,.5)';g.shadowBlur=14*s;g.beginPath();g.roundRect(-w/2,-h/2,w,h,h/2);g.fill();g.shadowBlur=0;
  const v=WHO[i][3];txt(v,done?-16*s:0,11*s,33*s,{c:done?'#2A1248':'#fff',edge:0});if(done){g.font=`800 ${33*s}px "Anek Bangla", sans-serif`;const e=g.measureText(v).width/2-2*s;g.strokeStyle='#2A1248';g.lineWidth=5.5*s;g.lineCap=g.lineJoin='round';g.beginPath();const p=ez((t-on-(i?.62:.44))/.25);g.moveTo(e,0);g.lineTo(e+8*s,8*s*Math.min(1,p*2));if(p>.4)g.lineTo(e+8*s+16*s*(p-.4)/.6,8*s-20*s*(p-.4)/.6);g.stroke()}
  g.restore();
  // a hand that taps
  const hx=cl((t-on-.02)/.35),out=ez((t-on-(i?.8:.62))/.3);if(hx>0&&out<1){g.save();g.globalAlpha=ez(hx)*(1-out);g.translate(x+mix(120,46,ez(hx))*s,y+(94+mix(110,16,ez(hx)))*s);g.rotate(-.35);g.scale(.95*s*(1-.08*press),.95*s*(1-.08*press));g.fillStyle='#FFF4DC';g.strokeStyle='#2A1248';g.lineWidth=5;g.lineJoin='round';const p=new Path2D('M-8 0C-8 -12 10 -12 10 0V30L34 36C46 39 50 46 48 58L42 88H2L-22 56C-28 46 -16 40 -8 48Z');g.fill(p);g.stroke(p);g.restore()}}
function shade(x,y,s,a,t,look){if(a<=0||s<=0)return;g.save();g.globalAlpha=a;g.translate(x,y);g.scale(s,s);const w=k=>Math.sin(t*1.6+k)*5;
  g.save();g.globalCompositeOperation='screen';rad(0,-190,340,[[0,'rgba(150,104,224,.42)'],[1,'rgba(90,50,160,0)']],1.2);g.restore();
  // hands
  for(const m of[-1,1]){g.save();g.scale(m,1);g.fillStyle='#0B0616';g.beginPath();g.moveTo(70,-250);g.bezierCurveTo(150,-250+w(1),190,-190,196+w(2),-128);for(let i=0;i<4;i++){const fx=196-i*20+w(i+m);g.lineTo(fx+8,-60+Math.abs(i-1.5)*-8+w(i)*.8);g.lineTo(fx-9,-118)}g.bezierCurveTo(120,-150,96,-140,70,-120);g.fill();g.restore()}
  const q=g.createLinearGradient(0,-430,0,60);q.addColorStop(0,'#150C26');q.addColorStop(.72,'#080412');q.addColorStop(1,'rgba(8,4,18,0)');g.fillStyle=q;g.beginPath();g.moveTo(0,-430);g.bezierCurveTo(66,-430,86,-360,84,-300);g.bezierCurveTo(130,-270,140,-160,136,-40);for(let i=0;i<=8;i++)g.lineTo(136-i*34,(i%2?-6:58)+w(i));g.bezierCurveTo(-140,-160,-130,-270,-84,-300);g.bezierCurveTo(-86,-360,-66,-430,0,-430);g.fill();
  g.fillStyle='#030109';g.beginPath();g.ellipse(0,-338,52,64,0,0,TAU);g.fill();const bl=Math.sin(t*2.1)>.985?.12:1;for(const m of[-1,1]){g.save();g.globalCompositeOperation='screen';rad(m*22,-346,46,[[0,'rgba(220,232,255,.9)'],[.3,'rgba(170,190,255,.4)'],[1,'rgba(120,120,255,0)']]);g.restore();g.fillStyle='#F4F7FF';g.beginPath();g.ellipse(m*22,-346,10,14*bl,m*.18,0,TAU);g.fill()}
  const o=1+.06*Math.sin(t*5);g.fillStyle='rgba(206,214,245,.62)';g.beginPath();g.moveTo(-15,-300);g.bezierCurveTo(-15,-326*1,15,-326,15,-300);g.lineTo(13,-272*1+w(3)*.3);g.lineTo(8,-284);g.lineTo(3,-262*o+w(4)*.3);g.lineTo(-3,-282);g.lineTo(-9,-268+w(5)*.3);g.lineTo(-13,-286);g.closePath();g.fill();g.restore()}
function palm(x,y,h,l,t){g.save();g.translate(x,y);g.strokeStyle=g.fillStyle='#120926';g.lineWidth=h*.045;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(l*h*.1,-h*.5,l*h*.16,-h);g.stroke();g.translate(l*h*.16,-h);for(let i=0;i<7;i++){const a=-Math.PI*(i/6)+Math.sin(t*.9+i)*.03,r=h*.4;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(Math.cos(a)*r*.7,Math.sin(a)*r*.62-r*.18,Math.cos(a)*r,Math.sin(a)*r*.5+r*.28);g.quadraticCurveTo(Math.cos(a)*r*.5,Math.sin(a)*r*.3,0,0);g.fill()}g.restore()}
const arrow=(x,y,U,t)=>{g.save();g.translate(x,y+Math.sin(t*9)*9*U);g.fillStyle='#FFD98F';g.strokeStyle='#1A0C30';g.lineWidth=7*U;g.lineJoin='round';const p=new Path2D();p.moveTo(-15*U,0);p.lineTo(15*U,0);p.lineTo(15*U,46*U);p.lineTo(42*U,46*U);p.lineTo(0,96*U);p.lineTo(-42*U,46*U);p.lineTo(-15*U,46*U);p.closePath();g.stroke(p);g.fill(p);g.restore()};
const LOOK = { youtube: ['yt', 'ইউটিউব', 'সাবস্ক্রাইব', '#E3262B', 'YouTube', 'Subscribe'], facebook: ['fb', 'ফেসবুক', 'ফলো', '#2E6BE0', 'Facebook', 'Follow'], instagram: ['ig', 'ইনস্টাগ্রাম', 'ফলো', '#C23A86', 'Instagram', 'Follow'], tiktok: ['tt', 'টিকটক', 'ফলো', '#1D9A9A', 'TikTok', 'Follow'] };
const nfc = s => s.normalize('NFC');
/** What is said at the end, for the places that the channel has. */
export function endWords(ch, { bn = true, scary = false, story = true } = {}) {
  const have = Object.keys(LOOK).filter(k => ch[k]), subscribe = have.includes('youtube'), rest = have.filter(k => k !== 'youtube'), list = (l, and) => l.length > 1 ? `${l.slice(0, -1).join(', ')} ${and} ${l.at(-1)}` : l[0];
  if (!bn) return ['Wait, do not go yet.', subscribe ? 'If you liked it, subscribe on YouTube.' : '', rest.length ? `Follow on ${list(rest.map(k => LOOK[k][4]), 'and')}.` : '', have.length ? 'All the links are below.' : '', ch.name ? `${ch.name}.` : '', scary ? 'And do not listen to the next one alone.' : 'See you in the next one.'].filter(Boolean).join(' ');
  return ['দাঁড়ান। এখনই যাবেন না।', subscribe ? `${story ? 'গল্পটা' : 'ভিডিওটা'} ভালো লাগলে ইউটিউবে সাবস্ক্রাইব করুন।` : '', rest.length ? `${list(rest.map(k => LOOK[k][1] + (rest.at(-1) === k ? { tiktok: 'ে', facebook: 'ে', instagram: 'ে' }[k] : '')), 'আর')} ফলো করুন।` : '', have.length ? 'সব লিঙ্ক নিচেই দেওয়া আছে।' : '', ch.name ? `${ch.name}।` : '', scary ? 'পরের গল্পটাও, একা শুনবেন না।' : story ? 'পরের গল্পে আবার দেখা হবে।' : 'পরের ভিডিওতে আবার দেখা হবে।'].filter(Boolean).join(' ');
}
/** When each lamp lights: at the word that names its place. */
function moments(words, lead, name, dur) {
  const w = words.map(x => ({ t: x.start + lead, s: nfc(x.text).toLowerCase() })), find = (...keys) => w.find(x => keys.some(k => x.s.startsWith(nfc(k).toLowerCase())))?.t, on = WHO.map(p => find(...p.key)); let last = Math.max(1.2, dur * .2);
  const list = on.map(v => last = Math.max(v ?? last + .7, last + (v === undefined ? 0 : .05))), first = nfc(name).toLowerCase().split(/\s+/)[0], k = first ? w.findLast(x => x.s.replace(/[^\p{L}\p{M}\p{N}]/gu, '') === first)?.t : undefined, link = find('সব', 'all', 'link', 'লিংক', 'লিঙ্ক');
  const logo = Math.max(k ?? last + 1.6, last + 1); return { on: list, logo: logo - .3, link: link === undefined || link > logo ? 1e9 : link - .15 };
}
/** `o`: name, places (keys of the channel), words and lead of the voice, scary, dur. */
export function drawEnding(canvas, t, W, H, o) {
  g = canvas; shapes(); g.save(); g.lineCap = g.lineJoin = 'round'; const bn = !/[a-z]/i.test((o.words || []).slice(0, 8).map(w => w.text).join('')), END = o.dur || 12;
  WHO = (o.places?.length ? o.places : ['youtube', 'facebook', 'instagram', 'tiktok']).filter(k => LOOK[k]).slice(0, 4).map(k => { const [icon, name, press, colour, en, go] = LOOK[k]; return Object.assign([icon, bn ? name : en, o.name || '', bn ? press : go, colour], { key: [name, en] }); });
  const M = moments(o.words || [], o.lead || 0, o.name || '', END), LOGO = M.logo, LINK = M.link; ON = M.on; const N = Math.max(1, ON.length), LAST = ON.at(-1) ?? 1;
  const tall=H>W,U=tall?W/1080:W/1920,cx=W/2;
  const lit=ON.reduce((n,a)=>n+ez((t-a)/.6),0)/N,gone=ez((t-LAST-.25)/.9),shake=t<.6?(1-t/.6)*9*U:0;g.save();g.translate(Math.sin(t*70)*shake,Math.cos(t*57)*shake);
  let q=g.createRadialGradient(cx,H*.36,0,cx,H*.42,Math.hypot(W,H)*.62);const m=(a,b)=>`rgb(${a.map((v,j)=>Math.round(mix(v,b[j],lit))).join()})`;q.addColorStop(0,m([58,36,92],[134,88,184]));q.addColorStop(.4,m([32,18,58],[78,44,122]));q.addColorStop(1,m([9,5,18],[27,14,48]));g.fillStyle=q;g.fillRect(-20,-20,W+40,H+40);
  for(let i=0;i<70;i++){const y=rnd(i+9)*H*.6;g.globalAlpha=(.25+.55*rnd(i+50))*(.6+.4*Math.sin(t*2+i));g.fillStyle='#E9DCFF';g.fillRect(rnd(i)*W,y,2.6*U,2.6*U)}g.globalAlpha=1;
  const my=tall?H*.40:H*.40,mr=(tall?250:215)*U;g.save();g.globalCompositeOperation='screen';rad(cx,my,mr*2.6,[[0,'rgba(214,190,255,.5)'],[1,'rgba(120,80,200,0)']]);g.restore();const MA=1-ez((t-LOGO)/.4);g.fillStyle='#EADFF5';g.globalAlpha=.9*MA;g.beginPath();g.arc(cx,my,mr,0,TAU);g.fill();g.globalAlpha=.16*MA;g.fillStyle='#8F78B8';for(const[a,b,r]of[[-.4,-.3,.22],[.35,.1,.3],[-.1,.5,.16],[.2,-.55,.12]]){g.beginPath();g.arc(cx+a*mr,my+b*mr,r*mr,0,TAU);g.fill()}g.globalAlpha=1;
  const gy=tall?H*.80:H*.86;palm(W*(tall?-.02:.06),gy+20,(tall?620:560)*U,1,t);palm(W*(tall?.12:.15),gy+20,(tall?430:400)*U,-1,t+2);palm(W*(tall?1.02:.95),gy+20,(tall?640:590)*U,-1,t+1);palm(W*(tall?.9:.865),gy+20,(tall?440:390)*U,1,t+3);
  // the hut far away: its window lights up too
  g.fillStyle='#140A2A';const hx=W*(tall?.74:.745),hs=U*(tall?1.1:1);g.beginPath();g.moveTo(hx-120*hs,gy-88*hs);g.lineTo(hx,gy-170*hs);g.lineTo(hx+120*hs,gy-88*hs);g.fill();g.fillRect(hx-92*hs,gy-90*hs,184*hs,130*hs);g.fillStyle=`rgba(255,178,74,${.25+.75*lit})`;g.fillRect(hx-18*hs,gy-62*hs,36*hs,36*hs);g.fillStyle='#140A2A';g.fillRect(hx-2*hs,gy-62*hs,4*hs,36*hs);g.fillRect(hx-18*hs,gy-46*hs,36*hs,4*hs);
  q=g.createLinearGradient(0,gy-10,0,H);q.addColorStop(0,m([26,15,44],[48,28,76]));q.addColorStop(1,'#0A0514');g.fillStyle=q;g.beginPath();g.moveTo(-20,gy+10*U);g.quadraticCurveTo(W*.3,gy-24*U,W*.55,gy+4*U);g.quadraticCurveTo(W*.8,gy+30*U,W+20,gy-4*U);g.lineTo(W+20,H+20);g.lineTo(-20,H+20);g.fill();
  if (o.scary) {
  // the shadow: close at first, one step back with every light
  const step=Math.min(3,ON.reduce((n,a,i)=>i<3?n+ez((t-a-.1)/.7):n,0)+Math.max(0,3-N)*ez((t-LAST)/.7)),come=back(t/.5),big=[tall?2.15:1.72,tall?1.7:1.36,tall?1.3:1.04,tall?.95:.76],i0=Math.min(2,Math.floor(step)),sz=mix(big[i0],big[i0+1],step-i0)*U*mix(.86,1,come)*(1+.012*Math.sin(t*2.4))*(1+cl(t/8)*.05*(1-cl(step)));
  shade(cx+Math.sin(t*.8)*8*U,mix(tall?H*.885:H*1.02,gy+18*U,step/3)-gone*60*U,sz*(1+gone*.5),(1-gone)*cl(t/.15),t);
  if(gone>0&&gone<1)for(let i=0;i<26;i++){const a=rnd(i)*TAU,r=(60+gone*(200+rnd(i+7)*260))*U;rad(cx+Math.cos(a)*r,gy-190*U+Math.sin(a)*r*.7-gone*120*U,(50+rnd(i+3)*70)*U,[[0,`rgba(20,10,40,${.5*(1-gone)})`],[1,'rgba(20,10,40,0)']])}
  }
  for(let i=0;i<9;i++){const x=((i*W/6+t*(14+i*3)*U*(i%2?1:-1))%(W*1.5)+W*1.5)%(W*1.5)-W*.25;rad(x,gy+(rnd(i+20)*150-50)*U,(300+rnd(i)*160)*U,[[0,`rgba(${lit>.5?'214,190,250':'150,130,200'},.17)`],[1,'rgba(150,130,200,0)']],.32)}
  // lanterns
  const P = (tall ? { 1: [[.5, .085, 1.6]], 2: [[.215, .085, 1.5], [.785, .085, 1.5]], 3: [[.215, .085, 1.5], [.785, .085, 1.5], [.215, .555, 1.35]] }[N] || [[.215, .085, 1.5], [.785, .085, 1.5], [.215, .555, 1.35], [.785, .555, 1.35]] : { 1: [[.17, .13, 1.5]], 2: [[.17, .13, 1.5], [.83, .13, 1.5]], 3: [[.105, .13, 1.45], [.27, .07, 1.45], [.83, .13, 1.45]] }[N] || [[.105, .13, 1.45], [.27, .07, 1.45], [.73, .07, 1.45], [.895, .13, 1.45]]).slice(0, ON.length);
  if(tall&&N>2){for(const s of N>3?[0,1]:[0]){g.strokeStyle='#8E6B3A';g.lineWidth=3*U;g.beginPath();g.moveTo(W*(s?.985:.015),-10);g.quadraticCurveTo(W*(s?.99:.01),H*.45,W*(s?.785:.215),H*.535);g.stroke()}}
  P.forEach(([x,y,s],i)=>{const top=tall?(i<2?-20:H*.535):-20;lantern(i,W*x,H*y+13*s*U,s*U,top,t)});P.forEach(([x,y,s],i)=>label(i,W*x,H*y+(i<4?238:0)*s*U/1.0+ (tall?0:8*U),(tall?1.08:1.16)*U,t));
  for(let i=0;i<26;i++){const p=(t*.12*(.6+rnd(i))+rnd(i+4))%1;g.globalAlpha=Math.sin(p*Math.PI)*.8*lit;g.fillStyle='#FFD98F';g.beginPath();g.arc((rnd(i+60)+Math.sin(t+i)*.012)*W,gy-p*H*.55,(1.6+rnd(i)*2.6)*U,0,TAU);g.fill()}g.globalAlpha=1;
  // the first words, then the name of the channel
  const L = ez((t - LOGO) / .2), hook = o.hook || '';
  if (hook && t < ON[0] - .5) { const a = 1 - ez((t - (ON[0] - .8)) / .25), k = back((t - .12) / .4); let size = (tall ? 200 : 160) * U; g.font = `700 ${size}px "Atma"`; size *= Math.min(1, W * (tall ? .86 : .4) / g.measureText(hook).width); g.save(); g.globalAlpha = a * cl((t - .1) / .1); g.translate(cx, H * .3); g.scale(k, k); txt(hook, 0, 0, size, { c: '#FF5A3C', f: 'T', w: 700, lw: .14 }); g.restore(); }
  if (t > LINK) { const a = ez((t - LINK) / .3) * (1 - ez((t - LOGO + .1) / .25)); if (a > 0) { g.save(); g.globalAlpha = a; g.translate(cx, tall ? H * (N < 2 ? .53 : .47) : H * .56); const k = back((t - LINK) / .45); g.scale(k, k); txt(o.one ? bn ? 'পুরো ভিডিওর লিংক নিচে' : 'Full video below' : bn ? 'সব লিঙ্ক নিচে' : 'Links below', 0, 0, (tall ? o.one ? 92 : 120 : 96) * U, { c: '#FFD98F', f: 'T', w: 700 }); arrow(0, 44 * U, (tall ? 1.2 : 1) * U, t); g.restore(); } }
  if (L > 0 && o.name) { // the name, in the light
    const k = back((t - LOGO) / .6), y = tall ? H * (N < 2 ? .56 : .47) : H * .5, words = o.name.split(/\s+/), rows = words.length > 1 && (tall || N > 2 || o.name.length > 16) ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')].filter(Boolean) : [o.name], room = W * (tall ? .54 : N > 2 ? .3 : .44); let size = (tall ? 210 : 170) * U; g.font = `700 ${size}px "Atma"`; size *= Math.min(1, room / Math.max(...rows.map(r => g.measureText(r).width)));
    g.save(); g.globalAlpha = L; g.save(); g.globalCompositeOperation = 'screen'; rad(cx, y, room * .72, [[0, 'rgba(255,214,140,.55)'], [.5, 'rgba(190,130,255,.3)'], [1, 'rgba(120,60,200,0)']], .7); g.restore(); g.translate(cx, y + Math.sin(t * 1.6) * 5 * U); const z = k * (1 + cl((t - LOGO) / 6) * .05); g.scale(z, z); rows.forEach((r, i) => txt(r, 0, (i - (rows.length - 1) / 2) * size * 1.12 + size * .3, size, { c: '#FFE9B8', f: 'T', w: 700, lw: .12 })); g.restore();
  }
  g.restore();
  q=g.createRadialGradient(cx,H*.46,Math.min(W,H)*.5,cx,H*.5,Math.hypot(W,H)*.58);q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(1,'rgba(3,1,10,.62)');g.fillStyle=q;g.fillRect(0,0,W,H);
  if (t > END - .5) { g.fillStyle = `rgba(0,0,0,${ez((t - END + .5) / .48)})`; g.fillRect(0, 0, W, H); }
  g.restore();
}
export const PLACES = Object.keys(LOOK);
