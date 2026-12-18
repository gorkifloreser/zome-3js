"""PYTHONPATH=/usr/lib/freecad/lib /usr/bin/python3 qa/freecad.py /tmp/zome-qa"""
from pathlib import Path
import csv, json, sys, zipfile
import FreeCAD as App
import Part
root=Path(sys.argv[1])
results=[]
for case in json.loads((root/'manifest.json').read_text()):
    label=case['label']
    folder=root/label
    if label in ('captura','ahorro'):doc=App.newDocument("Zome")
    with zipfile.ZipFile(folder/'CAD.zip') as z:
        assert not z.testzip()
        z.extractall(folder/'raw')
    with zipfile.ZipFile(folder/'muestra.zip') as z:
        assert not z.testzip()
        assert len(json.loads(z.read('posiciones.json'))['positions'])==1
    for j,item in enumerate(case['expected']):
        code=item['code']
        base=folder/'raw'/code/(code+'.step')
        row=dict(case=label,code=code,error='',delta_mm=-1,cylinders=0,edit=False)
        try:
            s=Part.read(str(base))
            assert s.isValid() and s.isClosed() and len(s.Solids)==1 and s.Volume>0,'solid'
            s.check(True)
            box=s.optimalBoundingBox()
            row['delta_mm']=max(abs(a-b) for a,b in zip((box.XLength,box.YLength,box.ZLength),(item['span'],case['cfg']['w'],case['cfg']['t'])))
            assert row['delta_mm']<.001,'dimensions'
            assert abs(s.Volume/item['volume']-1)<.001,'volume'
            row['cylinders']=sum(isinstance(face.Surface,Part.Cylinder) for face in s.Faces)
            if not case['frames']:assert row['cylinders']>=16,'missing fillets'
            if label in ('captura','ahorro'):
                obj=doc.addObject('Part::Feature','Barra_'+code)
                obj.Label=code
                obj.Shape=s.copy()
                obj.Placement=App.Placement(App.Vector((j%3)*1000,(j//3)*140,0),App.Rotation())
                obj.addProperty('App::PropertyInteger','Copias','Zome')
                obj.Copias=case['cfg']['n']
                obj.addProperty('App::PropertyLength','Exterior','Zome')
                obj.Exterior=item['span']
            # Modify a disposable copy by a boolean and reopen the edited STEP.
            # No edited test part is distributed.
            center=s.Solids[0].CenterOfMass
            assert s.isInside(center,1e-6,True),"probe lies outside the solid"
            probe=Part.makeCylinder(1.5,box.ZLength+2,App.Vector(center.x,center.y,box.ZMin-1))
            cut=s.cut(probe)
            assert cut.isValid() and len(cut.Solids)==1 and cut.Volume<s.Volume-1,'cut'
            scratch=str(folder/'edit.step')
            cut.exportStep(scratch)
            restored=Part.read(scratch)
            assert restored.isValid() and restored.isClosed() and len(restored.Solids)==1 and abs(restored.Volume/cut.Volume-1)<1e-6,'reimport'
            row['edit']=True
        except Exception as err:
            row['error']=str(err)[:350]
            print('FAIL',row,flush=True)
        results.append(row)
    if label in ('captura','ahorro'):
        doc.recompute()
        name=str(folder/'Familias.FCStd')
        doc.saveAs(name);App.closeDocument(doc.Name)
        d=App.openDocument(name)
        assert len(d.Objects)==len(case['expected'])
        assert all(obj.Shape.isValid() and len(obj.Shape.Solids)==1 for obj in d.Objects)
        App.closeDocument(d.Name)
    print(label,len(results),'bad',sum(not r['edit'] for r in results),flush=True)
    (root/'freecad.json').write_text(json.dumps(results,indent=1))
print('version',App.Version()[:3],'max error',max(r['delta_mm'] for r in results))
