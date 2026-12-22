// Exact 3D triangle-surface overlap check for closed triangle soups.
// Broad phase: median-split AABB trees. Narrow phase: triangle SAT, including
// coplanar in-plane axes. A few interior samples also catch full containment.
// This is a geometric QA check, not a structural or CAM collision simulation.
const EPS = 1e-7;
const LEAF = 8;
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
function project(p,axis) { return p.map(x=>dot(x,axis)); }
function separated(a,b,axis) {
  if(norm2(axis)<1e-20)return false;
  const A=project(a,axis),B=project(b,axis);
  return Math.max(...A)<Math.min(...B)-EPS || Math.max(...B)<Math.min(...A)-EPS;
}
function triHits(A,B) {
  const ea=[sub(A[1],A[0]),sub(A[2],A[1]),sub(A[0],A[2])];
  const eb=[sub(B[1],B[0]),sub(B[2],B[1]),sub(B[0],B[2])];
  const na=cross(ea[0],sub(A[2],A[0]));
  const nb=cross(eb[0],sub(B[2],B[0]));
  const axes=[na,nb];
  for(const x of ea)for(const y of eb)axes.push(cross(x,y));
  // Necessary in-plane axes for coplanar and nearly coplanar triangles.
  for(const x of ea)axes.push(cross(na,x));
  for(const x of eb)axes.push(cross(nb,x));
  return !axes.some(axis=>separated(A,B,axis));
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
export function meshOverlap3D(arrA,arrB) {
  const A=triangles(arrA),B=triangles(arrB);
  if(!A.length||!B.length)return {intersects:false,kind:null,surfacePairs:0};
  const a=tree(A),b=tree(B),pairs=[];
  if(pairTree(a,b,pairs))return {intersects:true,kind:'surface',surfacePairs:pairs.length,examples:pairs.slice(0,4)};
  for(const p of containmentSample(A))if(inside(p,B))return {intersects:true,kind:'contained-A-in-B',surfacePairs:0};
  for(const p of containmentSample(B))if(inside(p,A))return {intersects:true,kind:'contained-B-in-A',surfacePairs:0};
  return {intersects:false,kind:null,surfacePairs:0};
}
