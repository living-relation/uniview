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
  const r=occt.ReadStepFile(fs.readFileSync(__dirname+'/fixtures/funnel.step'),null);assert(r.success);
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
// mesh file with rounded corners: a click must give one real face, not side + corner + top + corner + side
{
  const b=fs.readFileSync(__dirname+'/fixtures/clip.stl'),n=b.readUInt32LE(80),p=new Float32Array(n*9);for(let i=0;i<n;i++)for(let k=0;k<9;k++)p[i*9+k]=b.readFloatLE(84+i*50+12+k*4);
  const tp=T.buildTopo(p,null,null),F=[...Array(tp.nF).keys()].map(f=>Object.assign({f},T.faceInfo(tp,f))),at=(n,x)=>F.filter(i=>i.kind==='plane'&&V.dot(i.n,n)>0.9999&&Math.abs(V.dot(i.p,n)-x)<1e-3),V=T.V;
  assert.equal(tp.nF,47);
  const top=at([0,0,1],30);assert.equal(top.length,1);near(top[0].area,40*25,0.01); // stops at the tangent of the R5 corners
  const L=at([-1,0,0],25),R=at([1,0,0],25);assert.equal(L.length,1);assert.equal(R.length,1);
  const r5=F.filter(i=>i.kind==='cyl'&&!i.full&&Math.abs(i.r-5)<0.01&&Math.abs(i.h-25)<0.01);assert.equal(r5.length,2);r5.forEach(i=>near(i.span,Math.PI/2,0.02));
  // no line is drawn at a tangent: outline edges are the same as before the split
  assert(tp.edges.every(e=>e.f2<0||e.f1!==e.f2));
  // square-on between the two sides: 50, and the line ends on both faces wherever the clicks were
  const G=(i,pick)=>T.geomOf(tp,{type:'face',id:i.f,pick});
  for(const [a,c] of [[[-25,-20,20],[25,-3,-20]],[[-25,-2,-25],[25,-22,24]]]){const A=G(L[0],a),B=G(R[0],c),m=T.pairMeasure(A,B,'normal');near(m.vals[0].v,50);assert.equal(m.ext.length,0);near(V.dist(A.near(m.seg[0]),m.seg[0]),0);near(V.dist(B.near(m.seg[1]),m.seg[1]),0);near(V.dist(m.seg[0],m.seg[1]),50);}
  const pp=T.pairMeasure(G(L[0],[-25,-20,20]),G(R[0],[25,-3,10]),'point');near(V.dist(...pp.seg),pp.vals[0].v,1e-6);assert(pp.vals[0].v>50);
  // one pick: the line shown is the size shown
  const s1=(ent)=>[T.singleInfo(tp,ent).rows[0].v,T.singleSeg(tp,ent)];
  let [v,sg]=s1({type:'face',id:r5[0].f});near(V.dist(...sg),v);[v,sg]=s1({type:'edge',id:tp.edges.find(e=>e.kind==='line').id});near(V.dist(...sg),v);[v,sg]=s1({type:'edge',id:tp.edges.find(e=>e.kind==='circle').id});near(V.dist(...sg),v);
  assert.equal(T.singleSeg(tp,{type:'face',id:top[0].f}),null);assert(T.faceBorder(tp,top[0].f).length%6===0);
  // faces that do not overlap: a helper line leads from the end of the measure line back to the face
  const bx=box(10,10,10),by=T.buildTopo(bx.map((q,i)=>i%3===0?q+40:i%3===2?q+30:q),null,null),bz=T.buildTopo(bx,null,null),up=t=>[...Array(6).keys()].find(f=>T.faceInfo(t,f).n[2]>0.9),dn=t=>[...Array(6).keys()].find(f=>T.faceInfo(t,f).n[2]<-0.9);
  const mm=T.pairMeasure(T.geomOf(bz,{type:'face',id:up(bz),pick:[5,5,10]}),T.geomOf(by,{type:'face',id:dn(by),pick:[45,5,30]}),'normal');near(mm.vals[0].v,20);assert.equal(mm.ext.length,1);
  // every flat face with every parallel straight edge, hole axis and flat face, in both orders: the line is square-on and the value is the height above the plane
  {const flats=F.filter(i=>i.kind==='plane'),items=[...flats.map(i=>[{type:'face',id:i.f},i.p,null,i.n]),...F.filter(i=>i.kind==='cyl').map(i=>[{type:'face',id:i.f},i.p0,i.d]),...tp.edges.filter(e=>e.kind==='line').map(e=>[{type:'edge',id:e.id},e.p,e.d])];let pairs=0;
    for(const f of flats)for(const [ent,p0,d,n] of items){if(n?Math.abs(V.dot(n,f.n))<0.99999994:Math.abs(V.dot(d,f.n))>3e-4)continue;const h=Math.abs(V.dot(V.sub(p0,f.p),f.n)),X=T.geomOf(tp,{type:'face',id:f.f}),Y=T.geomOf(tp,ent);
      for(const [a,b] of [[X,Y],[Y,X]]){const m=T.pairMeasure(a,b,'normal');pairs++;near(m.vals[0].v,h,0.02);near(V.dist(...m.seg),m.vals[0].v);}}
    assert(pairs>5000,`${pairs}`);}
  // same part with numbers rounded to 3 decimals, turned in space
  const c=Math.cos(0.7),s=Math.sin(0.7),q=p.slice();for(let i=0;i<q.length;i+=3){const x=c*p[i]-s*p[i+1],y=s*p[i]+c*p[i+1],z=p[i+2];q[i]=x;q[i+1]=c*y-s*z;q[i+2]=s*y+c*z;for(let k=0;k<3;k++)q[i+k]=Math.round(q[i+k]*1000)/1000;}
  const tq=T.buildTopo(q,null,null);assert([...Array(tq.nF).keys()].some(f=>{const i=T.faceInfo(tq,f);return i.kind==='plane'&&Math.abs(i.area-1000)<0.5;}));
  console.log('mesh faces test OK');
}
// flat faces with many holes that do not lie opposite each other: the answer is the same, and it takes few steps (this froze the page for seconds)
{
  const V=T.V,sq=a=>{const c=Math.cos(a),s=Math.sin(a),k=5/Math.max(Math.abs(c),Math.abs(s));return [c*k,s*k];};
  // sheet of nx x ny squares of 10 with a 6 mm hole each; skip(i,j) leaves a square out; put() places each point
  const sheet=(nx,ny,skip,up,put)=>{const p=[];for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){if(skip(i,j))continue;for(let k=0;k<48;k++){const a=k/48*2*Math.PI,b=(k+1)/48*2*Math.PI,A=sq(a),B=sq(b),x=i*10+5,y=j*10+5,q=[[x+3*Math.cos(a),y+3*Math.sin(a)],[x+A[0],y+A[1]],[x+B[0],y+B[1]],[x+3*Math.cos(b),y+3*Math.sin(b)]];for(const t of up?[0,1,2,0,2,3]:[0,2,1,0,3,2])p.push(...put(q[t]));}}return T.buildTopo(new Float32Array(p),null,null);};
  const c=Math.cos(0.7),s=Math.sin(0.7),turn=([x,y,z])=>{const u=c*x-s*y,w=s*x+c*y;return [u,c*w-s*z,s*w+c*z];};
  const run=(name,a,b,ov,at)=>{
    for(const t of [a,b]){assert.equal(t.nF,1);assert.equal(T.faceInfo(t,0).kind,'plane');}
    const A=T.geomOf(a,{type:'face',id:0,pick:at[0]}),B=T.geomOf(b,{type:'face',id:0,pick:at[1]}),m=T.pairMeasure(A,B,'normal'),n=T.faceIndex(a,0).tests+T.faceIndex(b,0).tests,all=a.T+b.T;
    near(m.vals[0].v,20,2e-3);assert.equal(m.ext.length,ov?0:1);assert(n<all,`${name}: ${n} triangles looked at, face has ${all}`);
    // the quick look-up says the same as walking every triangle
    let r=1,on=0;const rnd=()=>(r=r*16807%2147483647)/2147483647;for(let i=0;i<300;i++){const q=B.pts[Math.floor(rnd()*B.pts.length)],p=V.add(q,V.mul(turn([rnd()-0.5,rnd()-0.5,0]),12)),h=B.on(p);on+=h;assert.equal(h,V.dist(B.near(p),p)<=B.tol);}assert(on>50&&on<290,`${on}`);
  };
  const no=()=>false,plate=sheet(20,20,no,true,([x,y])=>turn([x,y,0]));
  run('side by side',plate,sheet(20,20,no,false,([x,y])=>turn([x+220,y,20])),false,[turn([1,1,0]),turn([419,199,20])]);
  run('opposite',plate,sheet(20,20,no,false,([x,y])=>turn([x+4,y+3,20])),true,[turn([5,5,0]),turn([199,198,20])]);
  // a small plate opposite the opening of a frame: the outer boxes overlap, the faces do not
  run('in the opening',sheet(20,20,(i,j)=>i>3&&i<16&&j>3&&j<16,true,([x,y])=>turn([x,y,0])),sheet(11,11,no,false,([x,y])=>turn([x+45,y+45,20])),false,[turn([1,1,0]),turn([100,100,20])]);
  console.log('many holes test OK');
}
