import bpy,bmesh,sys,pathlib
root=pathlib.Path(sys.argv[-1])
for file in sorted(root.rglob('*.stl')):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.wm.stl_import(filepath=str(file))
    obj=bpy.context.selected_objects[0]
    me=bmesh.new()
    me.from_mesh(obj.data)
    issues=sum(not e.is_manifold for e in me.edges)
    volume=me.calc_volume(signed=True)
    print('CHECK',file.name,len(me.faces),issues,volume)
    assert not issues and volume>0
    orig=obj.data.vertices[0].co.copy()
    obj.data.vertices[0].co.x+=.1
    assert obj.data.vertices[0].co!=orig
    me.free()
