"""Reference cases for the app. Run node reference.mjs | python3 verify_structures.py
Axes in mm. Linear pin-jointed members, translation fixed at all base vertices.
Rebuild gravity from all individual triangles, rather than the app's sector model.
"""
import sys, json
import numpy as np
from scipy.linalg import svdvals
import openseespy.opensees as op
out=[]
def level(v):
    return 0 if v=='CIMA' else int(v[1:3])
for ref in json.load(sys.stdin):
    c,edges=ref['cfg'],ref['edges']
    m,n,top=c['m'],c['n'],c['top']
    nodes={}
    for name,a,b,x,y in edges:
        nodes[a]=np.array(x)
        nodes[b]=np.array(y)
    tags={v:i+1 for i,v in enumerate(nodes)}
    def modes(k,without=False):
        ids={v:i for i,v in enumerate(v for v in nodes if k<=level(v)<m)}
        mat=[]
        for name,a,b,*_ in edges:
            if min(level(a),level(b))<k or min(level(a),level(b))==m:continue
            if without and level(a)==level(b)==k:continue
            row=np.zeros((len(ids),3))
            d=nodes[b]-nodes[a]; d/=np.linalg.norm(d)
            if a in ids: row[ids[a]]=-d
            if b in ids: row[ids[b]]= d
            mat.append(row.ravel())
        if not len(ids):return 0,None
        sv=svdvals(np.vstack(mat))
        return int(3*len(ids)-np.count_nonzero(sv>1e-12)),float(sv[-1])
    counts=[]
    for row in ref['stages']:
        k=row['k']
        after,sv=modes(k)
        before,_=modes(k,True)
        if row['after']!=after or row['before']!=before: print('Sensitivity',ref['rev'],k,row['after'],after,sv,file=sys.stderr)
        counts.append([before,after])
    # All triangular faces in the graph. Degree-2 shared edges counted only once.
    mass={v:0.0 for v in nodes}
    adj={v:set() for v in nodes}
    for name,a,b,*_ in edges:
        adj[a].add(b);adj[b].add(a)
        half=ref['spans'][name]*c['w']*c['t']*500/2e9
        mass[a]+=half;mass[b]+=half
    for a in nodes:
        for b in adj[a]:
            if a>=b:continue
            for q in adj[a]&adj[b]:
                if b>=q:continue
                area=np.linalg.norm(np.cross(nodes[b]-nodes[a],nodes[q]-nodes[a]))/2e6
                for v in [a,b,q]:
                    mass[v]+=area*(100 if max(map(level,(a,b,q)))>m-2 else 30)/3
    assert abs(sum(mass.values())-ref['g']['total'])<1e-7
    report={'id':ref['rev'],'top':top,'deg':ref['degrees'],'m':m,'modes':counts,'bars':len(edges),'sigmaMin':sv,'kg':sum(mass.values()),'maxAxialDiff':None,'maxSupportDiff':None}
    if after==0 and sv>1e-7:
        op.wipe();op.model('basic','-ndm',3,'-ndf',3)
        for v,p in nodes.items():
            op.node(tags[v],*p.tolist())
            if level(v)==m:op.fix(tags[v],1,1,1)
        # Common arbitrary EA, since only equilibrium forces are checked.
        op.uniaxialMaterial('Elastic',1,1.e4)
        for i,(_,a,b,*rest) in enumerate(edges,1):
            op.element('Truss',i,tags[a],tags[b],float(c['t']*c['w']),1)
        op.timeSeries('Linear',1);op.pattern('Plain',1,1)
        for v,kg in mass.items():op.load(tags[v],0.,-9.80665*kg,0.)
        op.system('BandGeneral');op.numberer('RCM');op.constraints('Plain')
        op.integrator('LoadControl',1.0);op.algorithm('Linear');op.analysis('Static')
        assert op.analyze(1)==0
        op.reactions()
        err=[];support=[];rows=ref['g']['table']
        for i,(name,a,b,*_) in enumerate(edges,1):
            row=rows[level(a)-top]
            theoretical=row['hoop'] if level(a)==level(b) else -row['low'][int(name.endswith("C"))]
            err.append(abs(op.eleResponse(i,'axialForce')[0]/1000-theoretical))
        for v,p in nodes.items():
            if level(v)==m:
                expect=p/np.linalg.norm(p)*rows[-1]['horizontal']
                expect[1]=rows[-1]['vertical']
                support.append(float(np.linalg.norm(np.array(op.nodeReaction(tags[v]))/1000-expect)))
        report.update(maxAxialDiff=max(err),maxSupportDiff=max(support))
        assert max(err+support)<1e-7
    out.append(report)
print(json.dumps(dict(solver=op.version(),cases=out),ensure_ascii=False,indent=2))
