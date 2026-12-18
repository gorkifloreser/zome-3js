"""Verify neutral CAD exports, ID mapping and forces using independent readers."""
import sys,json,zipfile,csv,io
from pathlib import Path
import numpy as np
import ezdxf
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import spsolve
root=Path(sys.argv[1])
tests=[]
for case in json.loads((root/'manifest.json').read_text()):
 folder=root/case['label']
 with zipfile.ZipFile(folder/'CAD.zip') as z:
  assert not z.testzip()
  rows=list(csv.DictReader(io.StringIO(z.read('Tablones.csv').decode('utf-8-sig'))))
  ids=[id for r in rows for id in r['piezas_en_orden'].split(' | ')]
  positions=json.loads(z.read('posiciones.json'))['positions']
  assert sorted(ids)==sorted(x['id'] for x in positions) and len(ids)==len(set(ids))==case['qty']
  count=0
  for filename in z.namelist():
   if not filename.endswith('.dxf'):continue
   doc=ezdxf.read(io.StringIO(z.read(filename).decode(),newline=None))
   assert doc.units==4
   layout=list(doc.modelspace());assert len(layout)==1
   path=layout[0]
   assert path.dxftype()=='LWPOLYLINE'
   assert path.closed==filename.endswith(('exterior.dxf','interior.dxf'))
   if not path.closed:assert path.has_arc
   assert not doc.audit().has_errors
   count+=1
  print(case['label'],'DXF',count,'OK',flush=True)
  tests.append(dict(label=case['label'],dxf=count))
 if not (folder/'effort.json').is_file():continue
 data=json.loads((folder/'effort.json').read_text())
 c=data['cfg']
 def level(name):return 0 if name=='CIMA' else int(name[1:3])
 nodes={}
 for _,a,b,p,q in data['edges']:nodes.update({a:np.array(p),b:np.array(q)})
 names=[key for key in sorted(nodes) if level(key)<c['m']]
 size=len(names)*3
 ix={v:3*i for i,v in enumerate(names)}
 side=[v for v in names if nodes[v][0]>1e-6]
 mat=[];L=[]
 for j,(_,a,b,p,q) in enumerate(data['edges']):
  d=nodes[b]-nodes[a];L.append(np.linalg.norm(d))
  for key,sign in [(a,-1),(b,1)]:
   if key in ix:
    for i in range(3): mat.append((j,ix[key]+i,sign*d[i]/L[-1]))
 rows,cols,vals=zip(*mat)
 B=coo_matrix((vals,(rows,cols)),shape=(len(L),size)).tocsr()
 D=diags(1/np.array(L))
 K=(B.T@D@B).tocsc()
 loads=np.zeros((size,4))
 for v,i in ix.items():
  loads[i+1,:]=-data['dead'][level(v)-c['top']]
  if v in side:
   loads[i,2]-=1/len(side);loads[i+1,3]+=1/len(side)
 loads[:,1]*=2
 u=spsolve(K,loads)
 f=D@B@u
 diff=float(np.max(np.abs(f-np.array(data['cases']).T)))
 assert diff<1e-6,diff
 tests[-1]['max_diff_kN']=diff
 print('Force difference',diff,flush=True)
(root/'other.json').write_text(json.dumps(tests))
