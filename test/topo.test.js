const T=require('../app/js/topo.js'),assert=require('assert'),fs=require('fs');
const near=(a,b,t=1e-3)=>assert(Math.abs(a-b)<=t,`${a} != ${b}`);
// box 10x20x30 soup
function box(a,b,c){const v=[[0,0,0],[a,0,0],[a,b,0],[0,b,0],[0,0,c],[a,0,c],[a,b,c],[0,b,c]];const q=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];const p=[];for(const f of q)for(const i of [0,1,2,0,2,3])p.push(...v[f[i]]);return new Float32Array(p);}
let tp=T.buildTopo(box(10,20,30),null,null);
assert.equal(tp.nF,6);assert.equal(tp.edges.length,12);assert.equal(tp.verts.length,8);near(tp.volume,6000);near(tp.area,2200);assert(tp.closed);
assert(tp.edges.every(e=>e.kind==='line'));
const f0=T.faceInfo(tp,0);assert.equal(f0.kind,'plane');near(f0.area,200);near(f0.perim,60);
// opposite faces distance, adjacent angle
const fz0=[...Array(6).keys()].find(f=>T.faceInfo(tp,f).n[2]<-0.9),fz1=[...Array(6).keys()].find(f=>T.faceInfo(tp,f).n[2]>0.9),fx=[...Array(6).keys()].find(f=>T.faceInfo(tp,f).n[0]>0.9);
let m=T.pairMeasure(T.geomOf(tp,{type:'face',id:fz0}),T.geomOf(tp,{type:'face',id:fz1}),'normal');near(m.vals[0].v,30);
m=T.pairMeasure(T.geomOf(tp,{type:'face',id:fz0}),T.geomOf(tp,{type:'face',id:fx}),'normal');assert.equal(m.vals[0].name,'Angle');near(m.vals[0].v,90);
// vertex-vertex diag
m=T.pairMeasure(T.geomOf(tp,{type:'vertex',id:tp.verts[0]}),T.geomOf(tp,{type:'vertex',id:tp.verts[tp.verts.length-1]}),'normal');assert(m.vals[0].v>9.99);
// cylinder r=5 h=12, 64 segs
function cyl(r,h,n){const p=[];for(let i=0;i<n;i++){const a=i/n*2*Math.PI,b=(i+1)/n*2*Math.PI,x0=r*Math.cos(a),y0=r*Math.sin(a),x1=r*Math.cos(b),y1=r*Math.sin(b);
 p.push(x0,y0,0,x1,y1,0,x1,y1,h, x0,y0,0,x1,y1,h,x0,y0,h, 0,0,0,x1,y1,0,x0,y0,0, 0,0,h,x0,y0,h,x1,y1,h);}return new Float32Array(p);}
tp=T.buildTopo(cyl(5,12,64),null,null);
assert.equal(tp.nF,3);assert.equal(tp.edges.length,2);assert.equal(tp.verts.length,0);
assert(tp.edges.every(e=>e.kind==='circle'));near(tp.edges[0].r,5,1e-4);
const side=[0,1,2].find(f=>T.faceInfo(tp,f).kind==='cyl');const ci=T.faceInfo(tp,side);near(ci.r,5,1e-3);near(ci.h,12);assert(ci.full);
const cap=[0,1,2].find(f=>T.faceInfo(tp,f).kind==='plane');assert(T.faceInfo(tp,cap).circ);
let s=T.singleInfo(tp,{type:'face',id:side});assert.equal(s.rows[0].name,'Diameter');near(s.rows[0].v,10,2e-3);
s=T.singleInfo(tp,{type:'edge',id:0});near(s.rows[0].v,10,1e-3);
m=T.pairMeasure(T.geomOf(tp,{type:'edge',id:0}),T.geomOf(tp,{type:'edge',id:1}),'normal');near(m.vals[0].v,12);assert.equal(m.vals[0].name,'Center distance');
console.log('topo unit tests OK');
// STEP funnel through occt
require('occt-import-js')().then(occt=>{
  const r=occt.ReadStepFile(fs.readFileSync(__dirname+'/../app/files/funnel.step'),null);assert(r.success);
  const me=r.meshes[0],pos=Float32Array.from(me.attributes.position.array),idx=Uint32Array.from(me.index.array),tf=new Int32Array(idx.length/3).fill(-1);
  me.brep_faces.forEach((f,i)=>{for(let t=f.first;t<=f.last;t++)tf[t]=i;});
  const t0=Date.now(),tp=T.buildTopo(pos,idx,tf);
  const kinds={};tp.edges.forEach(e=>kinds[e.kind]=(kinds[e.kind]||0)+1);const fk={};for(let f=0;f<tp.nF;f++){const k=T.faceInfo(tp,f).kind;fk[k]=(fk[k]||0)+1;}
  console.log('funnel STEP: meshes',r.meshes.length,'tris',tp.T,'faces',tp.nF,fk,'edges',tp.edges.length,kinds,'verts',tp.verts.length,'closed',tp.closed,'vol',tp.volume.toFixed(1),'ms',Date.now()-t0);
  assert.equal(tp.nF,22);assert(tp.closed);near(tp.volume,8750,10);assert.deepStrictEqual(tp.edges.filter(e=>e.kind==='circle').map(e=>(2*e.r).toFixed(1)).sort(),['50.8','54.0']);
  const circ=tp.edges.filter(e=>e.kind==='circle').map(e=>(2*e.r).toFixed(3));console.log('circle diameters',circ.join(' '));
  console.log('line lengths',[...new Set(tp.edges.filter(e=>e.kind==='line').map(e=>e.len.toFixed(2)))].join(' '));
  console.log('STEP funnel test OK');
}).catch(e=>{console.error(e);process.exit(1);});
