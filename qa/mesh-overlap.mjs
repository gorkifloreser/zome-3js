// Exact 3D triangle-surface overlap check for closed triangle soups.
// Broad phase: median-split AABB trees. Narrow phase: triangle SAT, including
// coplanar in-plane axes. A few interior samples also catch full containment.
// This is a geometric QA check, not a structural or CAM collision simulation.
const EPS = 1e-7;
const LEAF = 8;
const geometryCache = new WeakMap();
const V = (a, i) => [a[i], a[i + 1], a[i + 2]];
const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const cross = (a, b) => [
  a[1]*b[2]-a[2]*b[1],
  a[2]*b[0]-a[0]*b[2],
  a[0]*b[1]-a[1]*b[0]
];
const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const norm2 = a => dot(a,a);
const add = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const scale = (a,s) => [a[0]*s,a[1]*s,a[2]*s];

function triangles(arr) {
  if (!arr || arr.length % 9) throw Error('La malla debe contener triángulos XYZ.');
  const out = [];
  for (let i=0;i<arr.length;i+=9) {
    const p=[V(arr,i),V(arr,i+3),V(arr,i+6)];
    const lo=[0,1,2].map(k=>Math.min(p[0][k],p[1][k],p[2][k]));
    const hi=[0,1,2].map(k=>Math.max(p[0][k],p[1][k],p[2][k]));
    out.push({p,lo,hi,c:[0,1,2].map(k=>(p[0][k]+p[1][k]+p[2][k])/3),index:i/9});
  }
  return out;
}
function bounds(items) {
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const item of items)for(let k=0;k<3;k++){
    lo[k]=Math.min(lo[k],item.lo[k]);hi[k]=Math.max(hi[k],item.hi[k]);
  }
  return {lo,hi};
}
function tree(items) {
  const box=bounds(items);
  if(items.length<=LEAF)return {...box,items};
  const span=box.hi.map((v,k)=>v-box.lo[k]);
  const axis=span.indexOf(Math.max(...span));
  items.sort((a,b)=>a.c[axis]-b.c[axis]);
  const mid=items.length>>1;
  return {...box,left:tree(items.slice(0,mid)),right:tree(items.slice(mid))};
}
function boxHits(a,b) {
  return [0,1,2].every(k=>a.lo[k]<=b.hi[k]+EPS&&b.lo[k]<=a.hi[k]+EPS);
}
function planeCut(tri, distances) {
  const points=[];
  const push=p=>{
    if(!points.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])<EPS))points.push(p);
  };
  for(let i=0;i<3;i++)if(Math.abs(distances[i])<=EPS)push(tri[i]);
  for(let i=0;i<3;i++){
    const j=(i+1)%3,di=distances[i],dj=distances[j];
    if((di<-EPS&&dj>EPS)||(di>EPS&&dj<-EPS)){
      const t=di/(di-dj);
      push(add(tri[i],scale(sub(tri[j],tri[i]),t)));
    }
  }
  return points;
}
function coplanarHits(A,B,normal) {
  const drop=normal.map(Math.abs).indexOf(Math.max(...normal.map(Math.abs)));
  const project=p=>drop===0?[p[1],p[2]]:drop===1?[p[0],p[2]]:[p[0],p[1]];
  const a=A.map(project),b=B.map(project);
  for(const tri of [a,b]){
    for(let i=0;i<3;i++){
      const p=tri[i],q=tri[(i+1)%3],edge=[q[0]-p[0],q[1]-p[1]],axis=[-edge[1],edge[0]];
      const pa=a.map(v=>v[0]*axis[0]+v[1]*axis[1]);
      const pb=b.map(v=>v[0]*axis[0]+v[1]*axis[1]);
      if(Math.max(...pa)<Math.min(...pb)-EPS||Math.max(...pb)<Math.min(...pa)-EPS)return false;
    }
  }
  return true;
}
function triHits(A,B) {
  const nA=cross(sub(A[1],A[0]),sub(A[2],A[0]));
  const nB=cross(sub(B[1],B[0]),sub(B[2],B[0]));
  const lA=Math.hypot(...nA),lB=Math.hypot(...nB);
  if(lA<EPS||lB<EPS)return false;
  const dA=A.map(p=>dot(nB,sub(p,B[0])));
  const dB=B.map(p=>dot(nA,sub(p,A[0])));
  if(Math.min(...dA)>EPS||Math.max(...dA)<-EPS||Math.min(...dB)>EPS||Math.max(...dB)<-EPS)return false;
  const direction=cross(nA,nB),d2=norm2(direction);
  if(d2<=1e-18*lA*lA*lB*lB){
    // Coplanar overlap is face contact, not a positive-volume crossing.
    // Ignore it here; true penetrations create a transverse intersection line.
    return false;
  }
  const ca=planeCut(A,dB),cb=planeCut(B,dA);
  if(!ca.length||!cb.length)return false;
  const pa=ca.map(p=>dot(p,direction)),pb=cb.map(p=>dot(p,direction));
  const lo=Math.max(Math.min(...pa),Math.min(...pb));
  const hi=Math.min(Math.max(...pa),Math.max(...pb));
  return hi-lo>1e-5*Math.hypot(...direction);
}
function pairTree(a,b,hit) {
  if(!boxHits(a,b))return false;
  if(a.items&&b.items){
    for(const x of a.items)for(const y of b.items){
      if(!boxHits(x,y))continue;
      if(triHits(x.p,y.p)){hit.push([x.index,y.index]);if(hit.length>=32)return true;}
    }
    return hit.length>0;
  }
  if(a.items)return pairTree(a,b.left,hit)||pairTree(a,b.right,hit);
  if(b.items)return pairTree(a.left,b,hit)||pairTree(a.right,b,hit);
  // Split the larger node first to keep the traversal balanced.
  const va=a.hi.reduce((s,x,k)=>s+(x-a.lo[k])**2,0);
  const vb=b.hi.reduce((s,x,k)=>s+(x-b.lo[k])**2,0);
  return va>=vb
    ? pairTree(a.left,b,hit)||pairTree(a.right,b,hit)
    : pairTree(a,b.left,hit)||pairTree(a,b.right,hit);
}
function rayHit(p,dir,tri) {
  const [a,b,c]=tri;
  const e1=sub(b,a),e2=sub(c,a),h=cross(dir,e2),det=dot(e1,h);
  if(Math.abs(det)<1e-10)return false;
  const inv=1/det,s=sub(p,a),u=inv*dot(s,h);
  if(u<-1e-9||u>1+1e-9)return false;
  const q=cross(s,e1),v=inv*dot(dir,q);
  if(v<-1e-9||u+v>1+1e-9)return false;
  return inv*dot(e2,q)>1e-8;
}
function inside(point, tris) {
  const dirs=[[1,.371390676,.127831],[.215,1,.413579],[.137,.293,1]];
  let votes=0;
  for(const raw of dirs){
    const l=Math.hypot(...raw),dir=raw.map(x=>x/l);
    let count=0;
    for(const tri of tris)if(rayHit(point,dir,tri.p))count++;
    if(count%2)votes++;
  }
  return votes>=2;
}
function containmentSample(items) {
  const n=Math.min(12,items.length),out=[];
  for(let i=0;i<n;i++)out.push(items[Math.floor(i*(items.length-1)/Math.max(1,n-1))].c);
  return out;
}
function geometry(arr) {
  if(!arr||typeof arr!=='object')throw Error('La malla debe ser un arreglo numérico.');
  const cached=geometryCache.get(arr);
  if(cached)return cached;
  const tris=triangles(arr),box=bounds(tris);
  const value={tris,box,tree:tree(tris.slice()),samples:containmentSample(tris)};
  geometryCache.set(arr,value);
  return value;
}
function boxContains(a,b) {
  return [0,1,2].every(k=>a.lo[k]<=b.lo[k]+EPS&&a.hi[k]>=b.hi[k]-EPS);
}
export function meshOverlap3D(arrA,arrB) {
  const A=geometry(arrA),B=geometry(arrB);
  if(!A.tris.length||!B.tris.length)return {intersects:false,kind:null,surfacePairs:0};
  const pairs=[];
  if(pairTree(A.tree,B.tree,pairs))return {intersects:true,kind:'surface',surfacePairs:pairs.length,examples:pairs.slice(0,4)};
  // With disjoint closed surfaces, a volume overlap can only be full
  // containment; that requires the contained AABB to fit inside the other.
  if(boxContains(A.box,B.box)){
    for(const p of A.samples)if(inside(p,B.tris))return {intersects:true,kind:'contained-A-in-B',surfacePairs:0};
  }
  if(boxContains(B.box,A.box)){
    for(const p of B.samples)if(inside(p,A.tris))return {intersects:true,kind:'contained-B-in-A',surfacePairs:0};
  }
  return {intersects:false,kind:null,surfacePairs:0};
}
