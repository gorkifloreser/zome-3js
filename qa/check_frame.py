import bpy,sys,bmesh,pathlib
root=pathlib.Path(sys.argv[-1])
for file in sorted(root.rglob('*.obj')):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.wm.obj_import(filepath=str(file),use_split_objects=True)
    print('OBJ',file,len(bpy.context.selected_objects))
    for obj in bpy.context.selected_objects:
        me=bmesh.new()
        me.from_mesh(obj.data)
        issues=sum(not e.is_manifold for e in me.edges)
        volume=me.calc_volume(signed=True)
        if issues or volume<=0:print('ISSUE',obj.name,issues,volume)
        me.free()
