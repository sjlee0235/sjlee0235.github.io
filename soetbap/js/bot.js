import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const cv=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]};
const tex=(c,srgb)=>{const t=new THREE.CanvasTexture(c);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=coarse?4:8;return t};
export const coarse=typeof matchMedia!='undefined'&&matchMedia('(pointer:coarse)').matches;const RES=coarse?512:1024;
// 가까이서 봐도 흐려지지 않도록 모든 금속에 겹치는 잔무늬: R 알갱이, G 긁힘, B 얼룩
export const detail=(()=>{const N=512,[c,g]=cv(N),R=rng(77),img=g.createImageData(N,N),d=img.data,oct=(f)=>{const a=new Float32Array(f*f).map(()=>R());return(x,y)=>{const X=x/N*f,Y=y/N*f,i=X|0,j=Y|0,u=X-i,v=Y-j,s=u*u*(3-2*u),w=v*v*(3-2*v),p=(m,n)=>a[(n%f)*f+m%f];return(p(i,j)*(1-s)+p(i+1,j)*s)*(1-w)+(p(i,j+1)*(1-s)+p(i+1,j+1)*s)*w}},b=[4,8,16,32,64].map(oct),q=[128,256].map(oct);
 for(let y=0,k=0;y<N;y++)for(let x=0;x<N;x++,k+=4){let s=0,m=.5;for(const f of b){s+=f(x,y)*m;m*=.55}d[k]=255*(q[0](x,y)*.45+q[1](x,y)*.35+R()*.2);d[k+1]=0;d[k+2]=Math.max(0,Math.min(255,255*((s/1.05-.5)*1.9+.5)));d[k+3]=255}
 g.putImageData(img,0,0);g.globalCompositeOperation='lighter';for(let i=0;i<150;i++){const x=R()*N,y=R()*N,a=R()*6.3,l=14+R()*90;g.strokeStyle=`rgba(0,${90+R()*165|0},0,.8)`;g.lineWidth=.6+R()*.9;for(const ox of[-N,0,N])for(const oy of[-N,0,N]){g.beginPath();g.moveTo(x+ox,y+oy);g.lineTo(x+ox+Math.cos(a)*l,y+oy+Math.sin(a)*l);g.stroke()}}
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=coarse?4:8;return t})();
// 모서리는 도장이 벗겨져 쇠가 드러나고, 표면에는 잔무늬와 때가 낀다
// 직접 짠 셰이더가 이 기기에서 안 되면 plain()으로 모두 기본 재질로 바꾼다
export const customs=[];let flat=false;export const plain=()=>{flat=true;for(const m of customs)strip(m)};const strip=m=>{m.onBeforeCompile=()=>{};m.customProgramCacheKey=()=>'plain';m.needsUpdate=true};
const worn=m=>{customs.push(m);if(flat){strip(m);return m}m.onBeforeCompile=s=>{s.uniforms.dT={value:detail};s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float edge;varying float vE;varying vec3 vO,vG;').replace('#include <begin_vertex>','#include <begin_vertex>\nvE=edge;vO=position;vG=normal;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D dT;varying float vE;varying vec3 vO,vG;').replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
 vec3 ga=abs(vG);vec2 du=ga.x>ga.y&&ga.x>ga.z?vO.zy:ga.y>ga.z?vO.xz:vO.xy;vec3 d1=texture2D(dT,du*1.15).rgb,d2=texture2D(dT,du*.31+.37).rgb;
 float chipE=smoothstep(.42,.62,vE*.62+(d1.b-.5)*.55+(d1.r-.5)*.3)*step(.01,vE),scr=d1.g*.55;
 diffuseColor.rgb*=.78+.44*d1.r;diffuseColor.rgb*=mix(1.,.5,smoothstep(.52,.86,d2.b));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.5,.51)*(.7+.5*d1.r),max(chipE*.92,scr));
 roughnessFactor=clamp(roughnessFactor+(d1.r-.5)*.3+(d2.b-.5)*.22,.12,1.);roughnessFactor=mix(roughnessFactor,.3,max(chipE,scr));metalnessFactor=mix(metalnessFactor,1.,max(chipE,scr));`)
 .replace('#include <opaque_fragment>','outgoingLight=clamp(outgoingLight,vec3(0.),vec3(40.));\n#include <opaque_fragment>').replace('#include <normal_fragment_maps>',coarse?'#include <normal_fragment_maps>':`#include <normal_fragment_maps>
 {float hh=(d1.r*.35+d2.b*.5-chipE*.6-scr*.5)*.02;normal=perturbNormalArb(-vViewPosition,normal,vec2(dFdx(hh),dFdy(hh)),faceDirection);}`)};m.customProgramCacheKey=()=>'worn';return m};
const orm={};
// 벗겨진 도장, 긁힘, 녹물이 있는 금속 재질
const cache={};
export function paint(color,{seed=1,wear=1,decal,rough=.5,metal=.15}={}){const k=JSON.stringify([color,seed,wear,decal,rough,metal]);if(cache[k])return cache[k];
 const N=512,ok=JSON.stringify([seed,wear,decal,rough,metal]),had=orm[ok],[c,g]=cv(RES),[m,h]=cv(had?8:RES),R=rng(seed*977+7);g.scale(RES/N,RES/N);h.scale(RES/N,RES/N);g.fillStyle=color;g.fillRect(0,0,N,N);h.fillStyle=`rgb(150,${rough*255|0},${metal*255|0})`;h.fillRect(0,0,N,N);
 for(let i=0;i<260;i++){const x=R()*N,y=R()*N,r=20+R()*90;const q=g.createRadialGradient(x,y,0,x,y,r);const d=R()>.45;q.addColorStop(0,d?'rgba(8,8,10,.10)':'rgba(255,240,215,.05)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(x-r,y-r,2*r,2*r)}
 if(decal)decal=='stripe'?(()=>{g.save();g.beginPath();g.rect(0,350,N,92);g.clip();g.fillStyle='#d9a21b';g.fillRect(0,350,N,92);g.fillStyle='#15161a';for(let i=-2;i<12;i++){g.beginPath();g.moveTo(i*70,442);g.lineTo(i*70+35,442);g.lineTo(i*70+105,350);g.lineTo(i*70+70,350);g.fill()}g.restore()})():(()=>{g.fillStyle='rgba(236,229,214,.92)';g.font="250px 'Black Han Sans'";g.textAlign='center';g.textBaseline='middle';g.fillText(decal,N/2,N/2+10)})();
 for(let i=0;i<46*wear;i++){const x=R()*N,l=40+R()*190,y=R()*N;const q=g.createLinearGradient(0,y,0,y+l);q.addColorStop(0,'rgba(88,42,16,.5)');q.addColorStop(1,'rgba(60,28,10,0)');g.fillStyle=q;g.fillRect(x,y,2+R()*7,l)}
 const chip=(x,y,r)=>{const pts=[...Array(9)].map((_,i)=>{const a=i/9*6.283,q=r*(.45+R()*.8);return[x+Math.cos(a)*q,y+Math.sin(a)*q*.8]});for(const[ct,f,s]of[[g,'#6f5138',1.25],[g,'#a9acb0',1],[h,'rgb(70,78,255)',1]]){ct.fillStyle=f;ct.beginPath();pts.forEach(([a,b],i)=>ct[i?'lineTo':'moveTo'](x+(a-x)*s,y+(b-y)*s));ct.fill()}};
 for(let i=0;i<230*wear;i++){const e=R(),t=R()*N,d=Math.pow(R(),3)*46;const p=e<.25?[t,d]:e<.5?[t,N-d]:e<.75?[d,t]:[N-d,t];chip(...p,2+R()*9)}
 for(let i=0;i<34*wear;i++)chip(R()*N,R()*N,1+R()*6);
 for(let i=0;i<50*wear;i++){const x=R()*N,y=R()*N,a=R()*6.28,l=20+R()*130;for(const[ct,s]of[[g,'rgba(205,205,205,.5)'],[h,'rgb(95,80,230)']]){ct.strokeStyle=s;ct.lineWidth=.8+R()*1.4;ct.beginPath();ct.moveTo(x,y);ct.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);ct.stroke()}}
 g.strokeStyle='rgba(0,0,0,.65)';g.lineWidth=4;g.strokeRect(34,34,N-68,N-68);g.strokeStyle='rgba(255,255,255,.12)';g.lineWidth=2;g.strokeRect(38,38,N-76,N-76);h.strokeStyle='rgb(20,190,40)';h.lineWidth=5;h.strokeRect(34,34,N-68,N-68);g.strokeStyle='rgba(0,0,0,.45)';g.lineWidth=2.5;for(const[a,b,e,f]of seed%2?[[34,300,300,300],[300,300,300,478]]:[[190,34,190,200],[190,200,478,200]]){for(const q of[g,h]){q.beginPath();q.moveTo(a,b);q.lineTo(e,f);q.stroke()}}
 for(const x of[58,N-58])for(const y of[58,N-58]){g.fillStyle='#111';g.beginPath();g.arc(x,y,12,0,7);g.fill();g.fillStyle='#8b8d90';g.beginPath();g.arc(x-1,y-2,8,0,7);g.fill();h.fillStyle='rgb(20,170,60)';h.beginPath();h.arc(x,y,12,0,7);h.fill();h.fillStyle='rgb(250,90,240)';h.beginPath();h.arc(x-1,y-1,8,0,7);h.fill()}
 const mt=orm[ok]||(orm[ok]=tex(m));return cache[k]=worn(new THREE.MeshStandardMaterial({map:tex(c,1),roughnessMap:mt,metalnessMap:mt,...(coarse?{}:{bumpMap:mt,bumpScale:2.2}),roughness:1,metalness:1,envMapIntensity:1}))}
export const steel=paint('#5d6165',{seed:3,rough:.38,metal:.9,wear:.6});export const dark=paint('#22252a',{seed:5,rough:.5,metal:.7,wear:.7});
export const chrome=new THREE.MeshStandardMaterial({color:'#c9ced2',metalness:1,roughness:.16});export const rubber=new THREE.MeshStandardMaterial({color:'#0c0d0f',roughness:.7,metalness:.1});
export const glow=(c,i=6)=>new THREE.MeshStandardMaterial({color:'#000',emissive:c,emissiveIntensity:i});
export const M=(g,m,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=o.receiveShadow=true;return o};
// 둥근 상자 대신 각지게 깎은 철판. 깎인 면에는 edge 값을 남겨 벗겨진 쇠로 칠한다
export const B=(w,h,d,r=.06)=>{const g=new RoundedBoxGeometry(w,h,d,1,Math.min(r*.8,w/2-.001,h/2-.001,d/2-.001)),n=g.attributes.normal,e=new Float32Array(n.count);for(let i=0;i<n.count;i++)e[i]=Math.max(Math.abs(n.getX(i)),Math.abs(n.getY(i)),Math.abs(n.getZ(i)))<.99?1:0;g.computeVertexNormals();g.setAttribute('edge',new THREE.BufferAttribute(e,1));return g};export const C=(a,b,h,n=20)=>new THREE.CylinderGeometry(a,b,h,n);
const G=(...c)=>{const g=new THREE.Group();c.forEach(x=>g.add(x));return g};
const at=(g,x,y,z)=>{g.position.set(x,y,z);return g};
const piston=(x,y,z,l,rx=0,rz=0)=>{const g=G(M(C(.075,.075,l*.55),dark,0,-l*.22,0),M(C(.042,.042,l*.6),chrome,0,l*.22,0),M(new THREE.SphereGeometry(.075,14,10),steel,0,l*.5,0));g.position.set(x,y,z);g.rotation.set(rx,0,rz);return g};
const hose=(pts,r=.05)=>M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),18,r,7),rubber);
function hand(type,p){const g=new THREE.Group();
 if(type=='fist'){g.add(M(B(.74,.36,.74,.07),dark,0,-.12,0));for(let i=0;i<4;i++){g.add(M(B(.165,.4,.36,.045),steel,-.27+i*.18,-.42,.2),M(B(.165,.2,.42,.045),steel,-.27+i*.18,-.6,-.02))}g.add(M(B(.2,.42,.24,.05),steel,.42,-.32,.12,0,0,.25))}
 if(type=='hammer'){g.add(M(C(.2,.2,.5),chrome,0,-.2,0),M(C(.52,.6,.75,8),p,0,-.75,0),M(C(.63,.63,.14,8),steel,0,-1.14,0),M(C(.55,.55,.08,8),dark,0,-.36,0))}
 if(type=='claw'){g.add(M(C(.4,.36,.3),dark,0,-.1,0));for(let i=0;i<3;i++){const a=i*2.094+.5;const f=G(M(B(.24,.62,.2,.04),p,0,-.3,.12,-.45),M(new THREE.ConeGeometry(.15,.6,4),steel,0,-.82,.16,.35+Math.PI,0,0));f.rotation.y=a;const o=at(G(f),Math.sin(a)*.26,-.15,Math.cos(a)*.26);g.add(o)}}
 if(type=='saw'){g.add(M(B(.3,.7,.5,.05),dark,0,-.25,0));const s=new THREE.Shape(),n=26;for(let i=0;i<n*2;i++){const a=i/n*Math.PI,r=i%2?.72:.6;s[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r)}const bl=new THREE.Group();bl.position.set(.2,-.75,0);bl.rotation.y=Math.PI/2;bl.userData.spin=1;bl.add(M(new THREE.ExtrudeGeometry(s,{depth:.05,bevelEnabled:false}),steel));g.add(bl,M(C(.16,.16,.2),chrome,.22,-.75,0,0,0,Math.PI/2),M(B(.12,.5,1.2,.05),p,.2,-.32,0))}
 if(type=='piston'){g.add(M(B(.62,.5,.62,.06),dark,0,-.15,0),M(C(.17,.17,.7),chrome,0,-.5,0),M(B(.66,.34,.66,.06),steel,0,-.86,0));for(const x of[-.2,.2])for(const z of[-.2,.2])g.add(M(C(.06,.06,.6,10),chrome,x,-.5,z))}
 if(type=='shock'){g.add(M(B(.6,.34,.6,.06),dark,0,-.12,0));for(const x of[-.2,.2])g.add(M(C(.06,.08,.8,10),steel,x,-.62,0),M(new THREE.SphereGeometry(.12,14,10),chrome,x,-1.04,0));g.add(M(C(.05,.05,.4,8),glow('#7fd4ff',9),0,-1.04,0,0,0,Math.PI/2));for(let i=0;i<3;i++)g.add(M(new THREE.TorusGeometry(.3,.045,8,18),steel,0,-.36-i*.14,0,Math.PI/2))}
 return g}
function arm(side,p,o){const sh=new THREE.Group(),el=new THREE.Group(),w=o.w??1;
 sh.add(M(new THREE.SphereGeometry(.36,24,16),dark),M(B(.98*w,.92,1.12,.1),p,side*.2,.14,0,0,0,side*-.14),M(B(.2,.7,.9,.05),steel,side*(.2+.52*w),.05,0,0,0,side*-.14),M(C(.23,.23,.9),steel,0,-.62,0),M(B(.5*w,.55,.5,.06),dark,0,-.66,0),piston(side*.26,-.7,-.22,.9,0,0));
 sh.add(M(B(.8*w,.1,.96,.03),steel,side*.24,.64,0,0,0,side*-.14),M(B(.34*w,.12,.3,.03),dark,side*.24,.72,-.16,0,0,side*-.14),M(B(.74*w,.16,.06,.02),dark,side*.17,-.22,.55,0,0,side*-.14),M(C(.055,.055,.07,12),o.lamp||rubber,side*(.2+.36*w),.42,.57,Math.PI/2),hose([[side*.1,.1,-.5],[side*.3,-.4,-.62],[side*.16,-.95,-.4]],.05));
 for(let i=0;i<3;i++)sh.add(M(C(.05,.05,.06,6),chrome,side*.2+(-.28+i*.28)*w,.36,.57,Math.PI/2));
 el.position.set(0,-1.12,0);el.add(M(C(.27,.27,.66),steel,0,0,0,0,0,Math.PI/2),M(C(.17,.17,.76),chrome,0,0,0,0,0,Math.PI/2),M(B(.76*w,1.06,.82,.09),o.p2||p,0,-.68,0),M(B(.5*w,.7,.14,.04),dark,0,-.66,.44),M(B(.14,.8,.5,.04),steel,side*.44*w,-.68,0),piston(0,-.5,-.48,1,.1));
 el.add(M(B(.84*w,.14,.9,.03),steel,0,-.24,0),M(B(.84*w,.12,.9,.03),dark,0,-1.12,0),M(B(.1,.5,.34,.03),o.p2||p,side*.52*w,-.68,0));for(const y of[-.42,-.94])el.add(M(C(.045,.045,.05,6),chrome,side*.58*w,y,.0,0,0,Math.PI/2));
 for(let i=0;i<4;i++)el.add(M(B(.4*w,.05,.06,.02),steel,0,-.44-i*.15,.52));
 const hd=at(hand(o.hand||'fist',p),0,-1.3,0);el.add(hd);sh.add(el);return{sh,el,hd}}
let sh0;const shade=()=>{if(sh0)return sh0;const[c,g]=cv(128),q=g.createRadialGradient(64,64,4,64,64,64);q.addColorStop(0,'rgba(0,0,0,.85)');q.addColorStop(.5,'rgba(0,0,0,.45)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,128,128);return sh0=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})};
// 같은 관절 안의 같은 재질을 한 덩어리로 합쳐 그리기 횟수를 줄인다
export function weld(root){const gs=[];root.traverse(o=>{if(o.isGroup)gs.push(o)});for(const g of gs){const by=new Map();for(const m of[...g.children])if(m.isMesh&&!m.isInstancedMesh){m.updateMatrix();let q=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();for(const k of Object.keys(q.attributes))if(!['position','normal','uv','edge'].includes(k))q.deleteAttribute(k);if(!q.attributes.edge)q.setAttribute('edge',new THREE.BufferAttribute(new Float32Array(q.attributes.position.count),1));q.applyMatrix4(m.matrix);if(!by.has(m.material))by.set(m.material,[]);by.get(m.material).push(q);g.remove(m);m.geometry.dispose()}for(const[mat,l]of by){const m=new THREE.Mesh(mergeGeometries(l),mat);m.castShadow=m.receiveShadow=true;g.add(m)}}return root}
// parts: {armR,armL,head,body} 각각 {id,color}. 뜯어 온 부품은 원래 색을 유지한다
export function bot({color='#b9481a',no='7',eye='#ffc46b',bulk:W=1,parts}){
 const root=new THREE.Group(),wear=1.1,P=(c,s=11,x={})=>paint(c,{seed:s,wear,...x}),p=P(color),ps=P(color,12,{decal:'stripe'}),bc=parts.body.color||color,bp=P(bc),pn=P(bc,13,{decal:no}),hc=P(parts.head.color||color);
 const e=glow(eye,8),core=glow(parts.body.id=='cooler'?'#59c8ff':'#ff5a12',3),J={},body=new THREE.Group();
 const leg=s=>{const h=new THREE.Group(),k=new THREE.Group(),f=new THREE.Group();h.position.set(s*.52*W,1.92,0);h.add(M(C(.13,.13,.12,6),chrome,s*.33*W,0,0,0,0,Math.PI/2),M(B(.46*W,.5,.1,.03),p,0,-.4,.4),M(B(.1,.6,.5,.03),steel,s*.34*W,-.45,0),M(new THREE.SphereGeometry(.3,16,12),steel),M(B(.6*W,.92,.72,.08),p,0,-.42,0),piston(s*.2,-.5,-.42,.9));k.position.y=-.9;k.add(M(C(.09,.09,.1,6),chrome,0,.05,.45,Math.PI/2),M(B(.08,.6,.36,.03),steel,s*.35*W,-.42,0),hose([[s*.2,.05,-.35],[s*.34,-.35,-.5],[s*.2,-.75,-.3]],.04));k.add(M(C(.24,.24,.72*W),steel,0,0,0,0,0,Math.PI/2),M(B(.46*W,.4,.18,.06),ps,0,.04,.34),M(B(.64*W,.86,.78,.09),dark,0,-.42,0),M(B(.52*W,.72,.16,.05),p,0,-.4,.42),piston(0,-.35,-.46,.8));f.position.y=-.86;f.add(M(B(.84*W,.24,.8,.06),steel,0,-.04,-.1),M(B(.38*W,.22,.52,.06),steel,-.22*W,-.05,.52),M(B(.38*W,.22,.52,.06),steel,.22*W,-.05,.52),M(B(.9*W,.08,.5,.02),rubber,0,-.12,-.1),M(B(.7*W,.2,.5,.06),p,0,.13,.44));k.add(f);h.add(k);root.add(h);return{h,k,f,s}};
 J.legL=leg(-1);J.legR=leg(1);root.add(M(B(1.16*W,.46,.82,.08),dark,0,1.98,0),M(B(.46,.5,.2,.05),ps,0,1.9,.42));
 body.position.y=2.2;body.add(M(B(1.1*W,.16,.5,.04),bp,0,1.52,-.3),M(B(.5,.2,.2,.04),steel,0,1.36,.5),M(C(.2,.2,1.1*W,14),steel,0,.62,-.98,0,0,Math.PI/2),M(C(.21,.21,.08,14),dark,-.3*W,.62,-.98,0,0,Math.PI/2),M(C(.21,.21,.08,14),dark,.3*W,.62,-.98,0,0,Math.PI/2));for(const s of[-1,1]){body.add(M(B(.1,.6,.8,.03),steel,s*1.03*W,.86,0),M(B(.34*W,.3,.5,.05),bp,s*.42*W,.24,.34,-.2),M(C(.05,.05,.05,6),chrome,s*.9*W,1.26,.62,Math.PI/2),M(C(.05,.05,.05,6),chrome,s*.9*W,.52,.62,Math.PI/2));for(let i=0;i<4;i++)body.add(M(B(.05,.05,.56,.01),dark,s*1.09*W,.7+i*.11,0))}body.add(M(C(.42*W,.48*W,.4),rubber,0,.12,0));for(let i=0;i<3;i++)body.add(M(new THREE.TorusGeometry(.46*W,.045,8,22),steel,0,.02+i*.12,0,Math.PI/2));
 body.add(M(B(2.02*W,.95,1.24,.12),bp,0,.9,0),M(B(1.5*W,.46,1.06,.1),dark,0,.42,0),M(B(1.7*W,.24,1,.08),steel,0,1.42,-.04),M(B(1.3*W,.85,.45,.08),dark,0,.95,-.76));
 const chest=new THREE.Group();chest.position.set(0,.9,.62);chest.add(M(B(.84*W,.74,.2,.06),pn,-.48*W,.04,0),M(B(.84*W,.74,.2,.06),bp,.48*W,.04,0));
 for(let i=0;i<5;i++){chest.add(M(B(.6*W,.06,.08,.02),dark,.48*W,-.2+i*.12,.12));if(i<4)chest.add(M(B(.54*W,.035,.04,.01),core,.48*W,-.14+i*.12,.105))}
 if(parts.body.id=='armor')chest.add(M(B(1.9*W,.2,.34,.05),steel,0,.44,.02),M(B(1.7*W,.26,.36,.05),steel,0,-.42,.02),M(B(.16,1,.4,.04),steel,-W,0,-.02),M(B(.16,1,.4,.04),steel,W,0,-.02),M(B(.16,.8,.3,.04),steel,0,0,.06));
 if(parts.body.id=='cooler')for(const x of[-1,1])chest.add(M(C(.17,.17,.95,16),steel,x*1.02*W,0,-.05),M(C(.18,.18,.1,16),core,x*1.02*W,.22,-.05),M(C(.18,.18,.1,16),core,x*1.02*W,-.12,-.05),M(new THREE.SphereGeometry(.17,16,8),steel,x*1.02*W,.48,-.05));
 body.add(chest);
 for(const s of[-1,1])body.add(M(C(.11,.13,.95),chrome,s*.5*W,1.5,-.66,-.22),M(C(.15,.15,.12),dark,s*.5*W,1.95,-.76,-.22),hose([[s*.3,.4,.45],[s*.72,.25,.55],[s*.95,.55,.35],[s*.98,.95,-.1]]),hose([[s*.2,1.5,-.4],[s*.6,1.85,-.35],[s,1.6,-.15],[s*1.2*W,1.35,0]],.045));
 const hd=new THREE.Group(),hk=parts.head.id;hd.position.set(0,1.62,.16);hd.add(M(C(.2,.26,.24),rubber,0,-.05,0));
 if(hk=='dome')hd.add(M(new THREE.SphereGeometry(.38,22,14),hc,0,.2,0),M(B(.62,.12,.2,.04),dark,0,.2,.28),M(B(.13,.07,.08,.02),e,-.14,.2,.37),M(B(.13,.07,.08,.02),e,.14,.2,.37),M(B(.1,.42,.62,.04),steel,0,.46,-.02));
 else if(hk=='cage'){hd.add(M(B(.6,.52,.58,.08),hc,0,.24,0),M(C(.2,.22,.24,20),dark,.06,.26,.36,Math.PI/2),M(C(.13,.13,.05,20),e,.06,.26,.48,Math.PI/2),M(B(.12,.3,.5,.03),steel,-.36,.3,.05),M(C(.02,.02,.7,6),steel,-.36,.7,-.1));for(let i=0;i<3;i++)hd.add(M(B(.7,.04,.05,.01),steel,0,.06+i*.2,.33))}
 else hd.add(M(B(.62,.46,.66,.08),hc,0,.24,0),M(B(.68,.14,.7,.04),steel,0,.46,0),M(B(.52,.13,.1,.03),dark,0,.28,.32),M(B(.42,.055,.06,.015),e,0,.28,.365),M(B(.4,.14,.14,.04),steel,0,.07,.32),M(C(.02,.02,.6,6),steel,.27,.7,-.2));
 if(coarse)hd.add(halo(eye,1.5,0,.27,.5));body.add(hd);
 const A=(s,q)=>{const a=arm(s,P(q.color||color),{hand:q.id,lamp:s<0?e:0,w:W>1.1?1.12:1});a.sh.position.set(s*1.36*W,1.12,0);body.add(a.sh);a.s=s;return a};
 J.armR=A(-1,parts.armR);J.armL=A(1,parts.armL);root.add(body);weld(root);{const m=new THREE.Mesh(new THREE.PlaneGeometry(4.6*W,3.6),shade());m.rotation.x=-Math.PI/2;m.position.y=.02;m.renderOrder=-1;root.add(m);J.blob=m}
 Object.assign(J,{root,body,head:hd,chest,eye:e,W,spin:[]});root.traverse(o=>o.userData.spin&&J.spin.push(o));return J}
// 휴대폰에서는 번지는 빛 후처리 대신 빛 번짐 그림을 붙인다
let hz;export const halo=(c,s,x=0,y=0,z=0,o=.55)=>{if(!hz){const[k,g]=cv(64),q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(255,255,255,.9)');q.addColorStop(.25,'rgba(255,255,255,.35)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64);hz=new THREE.CanvasTexture(k)}const h=new THREE.Sprite(new THREE.SpriteMaterial({map:hz,color:c,transparent:true,opacity:o,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));h.position.set(x,y,z);h.scale.setScalar(s);return h};
export const partNode=(J,s)=>s=='head'?J.head:s=='body'?J.chest:J[s].sh;
