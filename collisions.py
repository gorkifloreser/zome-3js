"""Check intersections modulo rotational symmetry. Use the entire final solid.
Feed with node inspect3d.mjs [D n m top extraDeg t cut]. Units mm and mm³."""
import sys,json,numpy as np,manifold3d as md
d=json.load(sys.stdin)
mats=[]
for row in d['series']:
    verts,idx=np.unique(np.array(row['arr']).reshape(-1,3).round(7),axis=0,return_inverse=True)
    shape=md.Manifold(md.Mesh64(verts,idx.reshape(-1,3).astype(np.uint64)))
    assert shape.status()==md.Error.NoError,(row['code'],shape.status())
    mm=np.array(row['frame']).reshape(4,4).T
    mats.append(shape.transform(np.ascontiguousarray(mm[:3])))
objects=[(j,i,m.rotate((0,i*360/d['n'],0))) for j,m in enumerate(mats) for i in range(d['n'])]
errors=[];maximum=0;total=0;found=0
for k,p in enumerate(mats):
    lo,hi=np.array(p.bounding_box()).reshape(2,3)
    for j,i,q in objects:
        if j<k or (j==k and (i==0 or i>d['n']//2)):continue
        total+=1
        a,b=np.array(q.bounding_box()).reshape(2,3)
        if np.any(np.minimum(hi,b)-np.maximum(lo,a)<0):continue
        found+=1
        result=p^q
        assert result.status()==md.Error.NoError
        vol=abs(result.volume())
        maximum=max(vol,maximum)
        if vol>1e-2:errors.append((d['series'][k]['code'],d['series'][j]['code'],i,vol))
print(d['id'],total,found,len(errors),maximum,sorted(errors,key=lambda x:-x[3])[:4])
