import {Vector3,PerspectiveCamera,CatmullRomCurve3} from './three.core.js'

const clamp=v=>Math.min(1,Math.max(0,v))
const ease=(a,b,v)=>{const x=clamp((v-a)/(b-a));return x*x*(3-2*x)}
const mix=(a,b,p)=>a+(b-a)*p
const V=(...v)=>new Vector3(...v)
const W=1586,H=992
const image=new Image()
image.src='/scene'
const coast=new Image()
coast.src='/coast'

// Ground plane registration. Invert the initial camera at each highway bend.
const camera=new PerspectiveCamera(46.5,W/H,.05,1000)
function setCamera(lift){
 camera.position.set(0,4.5+lift*139,-lift*56)
 camera.rotation.x=-Math.atan2(camera.position.y,23.4*(1-lift))
 camera.updateMatrixWorld()
}
setCamera(0)
function ground(x,y){
 const ray=V(x/W*2-1,1-y/H*2,.5).unproject(camera).sub(camera.position)
 return ray.multiplyScalar(-4.5/ray.y).add(camera.position)
}
const highway=new CatmullRomCurve3([[42,957],[291,699],[457,601],[630,526],[771,473],[848,436],[837,415],[770,394],[779,379],[850,357],[875,345],[857,334],[832,328],[872,318]].map(p=>ground(...p)))
// UV sampling for the body panels, split into perspective-projected triangles.
function triangle(c,s,d){
 const [[u,v],[a,b],[e,f]]=s,[[x,y],[g,h],[j,k]]=d
 const det=(a-u)*(f-v)-(e-u)*(b-v)
 const m=((g-x)*(f-v)-(j-x)*(b-v))/det,n=((j-x)*(a-u)-(g-x)*(e-u))/det
 const r=((h-y)*(f-v)-(k-y)*(b-v))/det,t=((k-y)*(a-u)-(h-y)*(e-u))/det
 c.save();c.beginPath();c.moveTo(x,y);c.lineTo(g,h);c.lineTo(j,k);c.closePath();c.clip()
 c.transform(m,r,n,t,x-u*m-v*n,y-u*r-v*t);c.drawImage(image,0,0);c.restore()
}
function texture(c,s,d){
 if(!image.naturalWidth)return
 for(const ids of [[0,1,2],[0,2,3]])triangle(c,ids.map(i=>s[i]),ids.map(i=>d[i]))
}
function polygon(c,pts,color){
 c.beginPath();pts.forEach(p=>c.lineTo(...p));c.closePath();c.fillStyle=color;c.fill()
}
function coach(c,project,distance,lift){
 const rear=highway.getPointAt(distance),ahead=highway.getPointAt(distance+.068)
 const dir=ahead.clone().sub(rear).normalize(),side=V(-dir.z,0,dir.x)
 const corner=(x,y,z)=>project(rear.clone().addScaledVector(dir,z).addScaledVector(side,x).add(V(0,y,0)))
 const panel=(...pts)=>pts.map(p=>corner(...p))
 const roof=panel([-1,3.13,0],[1,3.13,0],[1,3.13,6.35],[-1,3.13,6.35])
 const back=panel([-1.14,3.1,0],[1.14,3.1,0],[1.14,.29,0],[-1.14,.29,0])
 const flankX=rear.clone().sub(camera.position).dot(side)<0?1.14:-1.14
 const flank=panel([flankX,3.1,0],[flankX,3.1,6.35],[flankX,.29,6.35],[flankX,.29,0])
 c.save()
 c.shadowColor='#050916';c.shadowBlur=14
 polygon(c,panel([-1.27,0,-.2],[1.28,0,-.2],[1.47,0,6.5],[-1.15,0,6.5]),'#070b13ba')
 c.restore()
 for(const z of [1.15,5.26])for(const x of [-1.06,1.06]){
 const at=corner(x,.39,z),radius=Math.hypot(...corner(x+.4,.39,z).map((v,i)=>v-at[i]))
 c.save();c.translate(...at);c.scale(.68,1)
 for(const [size,color] of [[1,'#10121e'],[.59,'#848996'],[.29,'#272b36']]){c.beginPath();c.arc(0,0,size*radius,0,7);c.fillStyle=color;c.fill()}
 c.rotate(distance*225);c.fillStyle='#e6ecff';c.fillRect(-radius*.48,-radius*.05,radius*.96,radius*.1);c.restore()
 }
 polygon(c,flank,'#a5aab6')
 texture(c,[[414,405],[603,439],[603,580],[414,676]],flank)
 polygon(c,back,'#ced3e0')
 texture(c,[[178,410],[403,404],[403,677],[160,684]],back)
 polygon(c,roof,'#dadfea')
 polygon(c,roof,'#cbd2df')
 polygon(c,panel([-.82,3.16,1.25],[.82,3.16,1.25],[.82,3.16,3.12],[-.82,3.16,3.12]),'#a7b0c1')
 polygon(c,panel([-.77,3.23,1.29],[.77,3.23,1.29],[.77,3.23,3.06],[-.77,3.23,3.06]),'#ecf1f5')
}
function sample(points){
 let lengths=[0],i=0
 for(let k=1;k<points.length;k++)lengths.push(lengths[k-1]+Math.hypot(points[k][0]-points[k-1][0],points[k][1]-points[k-1][1]))
 return Array.from({length:161},(_,j)=>{
 const d=lengths.at(-1)*j/160
 while(i<points.length-2&&lengths[i+1]<d)i++
 const f=(d-lengths[i])/(lengths[i+1]-lengths[i]||1)
 return points[i].map((v,k)=>mix(v,points[i+1][k],f))
 })
}
export function journey(stage){
 const sky=stage.querySelector('.summit'),mapEl=sky?.querySelector('.map'),track=mapEl?.track
 const canvas=document.createElement('canvas'),c=canvas.getContext('2d'),photo=stage.querySelector('.photo')
 canvas.className='journey';stage.append(canvas)
 let w,h,ratio,dpr,left,top,target=[],last=0
 function size(){
 w=stage.clientWidth;h=stage.clientHeight;ratio=Math.max(w/W,h/H);dpr=Math.min(2,devicePixelRatio)
 canvas.width=w*dpr;canvas.height=h*dpr
 left=(w-W*ratio)*(w<=760?.12:.5);top=(h-H*ratio)*.48
 if(track){
 track.map.invalidateSize({pan:false})
 target=sample(track.route.map(p=>{const a=track.map.latLngToContainerPoint(p);return [a.x,a.y]}))
 }
 }
 function paint(p){
 last=p
 if(!image.naturalWidth||!coast.naturalWidth||!canvas.isConnected)return
 const lift=ease(.34,.77,p),blend=ease(.655,.91,p),fade=ease(.285,.435,p)
 stage.style.setProperty('--shade',1-fade)
 if(track)mapEl.style.setProperty('--paths',ease(.935,.997,p))
 photo.style.opacity='0'
 if(sky){sky.style.opacity=ease(.72,.955,p);sky.style.pointerEvents=p>.98?'auto':'none'}
 c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h)
 if(p>=.999&&track)return
 const distance=.034+.53*Math.pow(clamp(p/.8),1.65)
 setCamera(lift)
 const center=highway.getPointAt(distance+.026).project(camera)
 const follow=clamp((1.38-w/h)*1.3)*ease(0,.25,p)*(1-lift)
 const offX=mix(left*(1-lift)+lift*(w-W*ratio)*.5,Math.min(0,Math.max(w-W*ratio,w/2-(center.x+1)*W*ratio/2)),follow)
 const project=v=>{const a=v.clone().project(camera);return [offX+ratio*(a.x+1)*W/2,top+ratio*(1-a.y)*H/2]}
 if(fade<1){
 c.save();c.globalAlpha=1-fade
 c.drawImage(coast,offX,top,W*ratio,H*ratio);c.restore()
 }
 if(fade>0&&blend<1){
 c.save();c.globalAlpha=fade*(1-ease(.6,.72,p))
 const edge=sign=>Array.from({length:161},(_,i)=>{const u=i/160,d=highway.getTangentAt(u);return project(highway.getPointAt(u).addScaledVector(V(-d.z,0,d.x),sign*3.8))})
 polygon(c,[...edge(1),...edge(-1).reverse()],'#35465a')
 for(const sign of [-1,1]){
 c.beginPath();edge(sign*.92).forEach(p=>c.lineTo(...p))
 c.strokeStyle='#d1dae4';c.lineWidth=1.3;c.stroke()
 }
 c.restore()
 }
 const coords=sample(highway.getPoints(300).map(project))
 c.save();c.lineCap='round';c.lineJoin='round';c.globalAlpha=1-ease(.95,1,p)
 c.beginPath()
 coords.forEach(([x,y],i)=>{const t=target[i]||[x,y];c.lineTo(mix(x,t[0],blend),mix(y,t[1],blend))})
 c.lineWidth=3+blend*3;c.shadowBlur=10;c.shadowColor='#ff701c';c.strokeStyle=blend>.6?'#008df4':'#ff982e';c.stroke();c.restore()
 c.save();c.globalAlpha=1-ease(.59,.79,p)
 coach(c,project,distance,lift)
 c.restore()
 }
 size()
 const ready=()=>paint(last)
 image.addEventListener('load',ready);coast.addEventListener('load',ready)
 const tl=gsap.timeline({scrollTrigger:{id:'ride',trigger:stage,pin:true,start:'top top',end:()=>'+='+Math.max(1250,innerHeight*2.45),scrub:.36,invalidateOnRefresh:true,onRefresh:()=>{size();paint(last)}}})
 const state={progress:0}
 tl.to(state,{progress:1,duration:1,ease:'none',onUpdate:()=>paint(state.progress)},0)
 .to(stage.querySelector('.vista'),{autoAlpha:0,scale:1.13,ease:'power1.inOut',duration:.17},.015)
 .to(stage.querySelectorAll('header,.copy,.dock,.down'),{autoAlpha:0,y:-45,duration:.20,stagger:.025},.025)
 paint(0)
 return ()=>{canvas.remove();image.removeEventListener('load',ready);coast.removeEventListener('load',ready)}
}

