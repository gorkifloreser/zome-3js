"""blender -b -t 4 --factory-startup --python-exit-code 1 --python qa/blender_check.py -- /tmp/zome-qa"""
import bpy,bmesh,json,sys
from pathlib import Path
from mathutils import Vector,Matrix
root=Path(sys.argv[-1])
cases=json.loads((root/'manifest.json').read_text())
out=[]
def empty():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC'
    scene.unit_settings.length_unit='MILLIMETERS'
    scene.unit_settings.scale_length=1
def check_mesh(o,item):
    bpy.context.view_layer.update()
    mesh=o.data
    actual=sorted(1000*x for x in o.dimensions)
    err=max(abs(a-b) for a,b in zip(actual,sorted(item['box'])))
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bad=sum(1 for e in bm.edges if not e.is_manifold or not e.is_contiguous)
    faces=len(bm.faces)
    vol=bm.calc_volume(signed=True)*abs(o.matrix_world.to_3x3().determinant())*1e9
    bm.free()
    assert err<.002 and bad==0 and faces==item['faces'] and abs(vol/item['volume']-1)<.0001, (o.name,err,bad,faces,item['faces'],vol/item['volume'])
    before=mesh.vertices[0].co.copy()
    mesh.vertices[0].co.x+=.0002
    mesh.update()
    assert (mesh.vertices[0].co-before).length>0
    mesh.vertices[0].co=before
    mesh.update()
    return err
for case in cases:
    base=root/case['label']
    expected=case['expected']
    for ext in ('obj','stl'):
        empty()
        for item in expected:
            code=item['code']
            path=str(base/'raw'/code/(code+'.'+ext))
            args=dict(filepath=path,global_scale=.001,forward_axis='Y',up_axis='Z')
            row=dict(name=code,case=case['label'],format=ext,valid=False)
            try:
                if ext=='obj':bpy.ops.wm.obj_import(**args)
                else:bpy.ops.wm.stl_import(**args,use_scene_unit=False)
                o=bpy.context.selected_objects[0]
                row['error_mm']=check_mesh(o,item)
                row['valid']=True
            except Exception as ex:
                row['error']=str(ex)
                print('FAILED',row,flush=True)
            out.append(row)
            for o in list(bpy.context.selected_objects):bpy.data.objects.remove(o,do_unlink=True)
    empty()
    bpy.ops.import_scene.gltf(filepath=str(base/'Conjunto.glb'))
    meshes={o.name:o for o in bpy.context.scene.objects if o.type=='MESH'}
    refs=json.loads((base/'raw/posiciones.json').read_text())['positions']
    assert set(meshes)==set(e['id'] for e in refs)
    threshold=0
    bpy.context.view_layer.update()
    for e in refs:
        o=meshes[e['id']]
        m=Matrix([e['matrixColumnMajor'][i:i+4] for i in range(0,16,4)]).transposed()
        a=m.to_translation()
        p=Vector((a.x,-a.z,a.y))
        threshold=max(threshold,(o.matrix_world.translation*1000-p).length)
    assert threshold<.004,threshold
    print('ASSEMBLY',case['label'],len(meshes),threshold,flush=True)
    if case['label'] in ('captura','ahorro'):
        collection=bpy.context.scene.collection
        groups={}
        for e in refs:
            o=meshes[e['id']]
            if o.data.users>1:o.data=o.data.copy()
            o.data.name=o.name
            name=e['code']
            if name not in groups:
                groups[name]=bpy.data.collections.new(name)
                collection.children.link(groups[name])
            for group in list(o.users_collection):group.objects.unlink(o)
            groups[name].objects.link(o)
        assert len(set(o.data for o in meshes.values()))==case['qty']
        for o in meshes.values():o.select_set(False)
        sample_id=refs[0]['id']
        sample=meshes[sample_id]
        bpy.context.view_layer.objects.active=sample
        sample.select_set(True)
        before=sample.data.vertices[0].co.copy()
        sample.data.vertices[0].co.x+=.0002
        bpy.ops.wm.save_as_mainfile(filepath=str(base/'scratch.blend'),compress=True)
        bpy.ops.wm.open_mainfile(filepath=str(base/'scratch.blend'))
        sample=bpy.data.objects[sample_id]
        assert abs(sample.data.vertices[0].co.x-before.x-.0002)<1e-7
        sample.data.vertices[0].co=before
        sample.data.update()
        sample.select_set(False)
        for screen in bpy.data.screens:
            for area in screen.areas:
                if area.type=='VIEW_3D':
                    area.spaces.active.region_3d.view_distance=6
                    area.spaces.active.region_3d.view_location=(0,0,1.10)
                    area.spaces.active.shading.color_type='MATERIAL'
        bpy.ops.wm.save_as_mainfile(filepath=str(base/'Zome.blend'),compress=True)
        bpy.ops.wm.open_mainfile(filepath=str(base/'Zome.blend'))
        assert len(bpy.context.scene.objects)==case["qty"] and all(o.data.users==1 for o in bpy.context.scene.objects)
        assert (bpy.data.objects[sample_id].data.vertices[0].co-before).length<1e-9
    (root/'blender.json').write_text(json.dumps(out,indent=1))
print('TOTAL',len(out),'invalid',len([r for r in out if not r['valid']]),flush=True)
