"""Blender 5.3 -b --factory-startup -P scripts/loft.py
Outputs a transparent 8 x 32 frame atlas in .movva. Each cell is 160 x 208.
node -e "require('sharp')('.movva/loft.png').webp({quality:90}).toFile('public/loft-team.webp')"
"""
import math as m
from pathlib import Path
import bpy
import bmesh
from mathutils import Matrix, Vector as V

out = Path.cwd() / ".movva"
out.mkdir(exist_ok=True)
scene = bpy.context.scene
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
scene.render.engine = "CYCLES"
scene.cycles.samples = 5
scene.cycles.max_bounces = 2
scene.cycles.use_denoising = True
prefs = bpy.context.preferences.addons["cycles"].preferences
try:
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    if any(d.type == "OPTIX" for d in prefs.devices):
        for d in prefs.devices:
            d.use = d.type == "OPTIX"
        scene.cycles.device = "GPU"
except TypeError:
    pass
scene.render.film_transparent = True
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.74,.8,1,1)
scene.world.node_tree.nodes["Background"].inputs[1].default_value = .75
scene.render.resolution_percentage = 100
scene.render.resolution_x = 160 * 8
scene.render.resolution_y = 208 * 32
scene.render.image_settings.color_mode = "RGBA"
scene.render.filepath = str(out / "loft.png")

def obj(data):
    o = bpy.data.objects.new("loft", data)
    scene.collection.objects.link(o)
    return o

camera = obj(bpy.data.cameras.new("orthographic"))
scene.camera = camera
camera.data.type = "ORTHO"
camera.data.ortho_scale = scene.render.resolution_y / 80
camera.rotation_euler.x = m.radians(60)
up = V((0,.5,m.sqrt(.75)))
camera.location = (0,-30*m.sqrt(.75),15)
for pos, power, tint in [((-4,-5,8),3.1,(1,.87,.74)),((2,4,4),2.8,(.85,.9,1))]:
    light = obj(bpy.data.lights.new("soft", "SUN"))
    light.data.energy, light.data.color, light.data.angle = power,tint,.35
    light.rotation_euler = (-V(pos)).to_track_quat("-Z","Y").to_euler()

meshes = {}
def ball(p,size,color,rot=None):
    if color not in meshes:
        mat=bpy.data.materials.new(color)
        mat.diffuse_color=tuple((v/255)**2.2 for v in bytes.fromhex(color))+(1,)
        mat.use_nodes=True
        mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value=mat.diffuse_color
        mesh=bpy.data.meshes.new(color)
        bm=bmesh.new()
        bmesh.ops.create_uvsphere(bm,u_segments=16,v_segments=12,radius=1)
        bm.to_mesh(mesh)
        bm.free()
        for face in mesh.polygons:
            face.use_smooth=True
        mesh.materials.append(mat)
        meshes[color]=mesh
    o=obj(meshes[color])
    o.location=base+turn@V(p)
    o.rotation_euler=(turn@rot if rot else turn).to_euler()
    o.scale=size

def limb(a,b,r,color):
    d=V(b)-V(a)
    ball((V(a)+V(b))/2,(r,r,d.length*.5+r*.65),color,d.to_track_quat("Z","Y").to_matrix())

dark,white,lime="1b2030","faffff","d3ff14"
for i,shirt in enumerate(["c0ff00","165de6","c6fa1a","f44742","242738","ff3782","ff650a","132956"]):
    hair=["21161a","312029","1d1419","412022","20151a","5a301b","241415","251724"][i]
    skin=["bc6539","d18a55","91482a","c17449","c68053","995532","d28951","a95a2b"][i]
    slim=i in (2,3,4,5)
    for frame in range(32):
        # Columns are phase. Four banks per actor: front/back walking, rest/gesture, seated.
        x,y=frame%8,i*4+frame//8
        walk,work=frame<16,frame>=24
        talk=20<=frame<24
        phase=2*m.pi*x/(8 if walk else 4)
        angle=125 if 8<=frame<16 or frame>=28 else (58 if walk or work else 36)
        turn=Matrix.Rotation(m.radians(angle),3,"Z")
        base=V(((x-3.5)*2,0,0))+up*((15.5-y)*2.6-.94)
        hip=.62 if work else 1.01-.045*m.cos(phase*2) if walk else 1.01
        z=hip+.015*m.sin(phase)*(not walk)
        if work:
            ball((0,0,.48),(.32,.31,.08),dark)
            limb((0,0,.12),(0,0,.49),.045,"727a8a")
            ball((0,.26,.77),(.29,.08,.34),"293348")
            for j in range(5):
                p=(.29*m.sin(j*1.257),.29*m.cos(j*1.257),.09)
                limb((0,0,.14),p,.028,dark)
                ball(p,(.048,)*3,dark)
        ball((0,0,hip),(.205,.157,.14),dark)
        for d in (-1,1):
            # Opposing strides with a planted stance and a raised swing foot.
            a=phase+(m.pi if d<0 else 0)
            sy=.32*m.cos(a) if walk else .067*d
            lift=.19*max(0,m.sin(a)) if walk else 0
            thigh=(.12*d,0,hip)
            foot=(.145*d,-.43 if work else sy,.124+lift)
            delta=V(foot)-V(thigh)
            bend=V((0,delta.z,-delta.y)).normalized()
            knee=(V(thigh)+V(foot))*.5+bend*m.sqrt(max(.001,.474**2-delta.length_squared/4))
            limb(thigh,knee,.109,dark)
            limb(knee,foot,.078,dark if slim or i in (1,7) else skin)
            ball((foot[0],foot[1]-.056,foot[2]-.02),(.095,.16,.083),white)
            ball((foot[0],foot[1]-.063,foot[2]-.07),(.098,.165,.043),lime if i in (0,2,6) else "d4e4f3")
            swing=.17*m.cos(a) if walk else 0
            elbow=(d*.31,swing,z+.217)
            hand=(d*.29,2*swing-.12,z+.025+abs(swing)*.46)
            if work:
                hand=(d*.18,-.44,z+.25+.04*d*m.sin(phase))
            elif talk and d==1:
                hand=(.4,-.3,z+.43+.105*m.sin(phase))
            shoulder=(d*.226,0,z+.465)
            limb(shoulder,elbow,.075,skin)
            limb(shoulder,(V(shoulder)+V(elbow))*.5,.103,shirt)
            limb(elbow,hand,.063,skin)
            ball(hand,(.067,.07,.091),skin)
        ball((0,0,z+.31),(.235 if slim else .257,.169,.346),shirt)
        limb((0,0,z+.05),(0,0,z+.37),.193 if slim else .208,shirt)
        for side in (-1,1):
            ink=dark if i in (0,2) else lime
            limb((-.06,.197*side,z+.35),(0,.207*side,z+.42),.016,ink)
            limb((0,.207*side,z+.42),(.056,.197*side,z+.38),.015,ink)
            ball((.042,.195*side,z+.456),(.024,)*3,ink)
        ball((0,0,z+.612),(.099,.095,.144),skin)
        h=z+.842+.014*m.sin(phase)
        ball((0,-.018,h),(.224,.214,.26),skin)
        ball((0,.018,h+.103),(.239,.227,.197),hair)
        ball((0,-.138,h+.178),(.218,.125,.105),hair)
        ball((0,-.233,h-.034),(.038,.04,.037),skin)
        for d in (-1,1):
            ball((.217*d,0,h-.02),(.041,.04,.06),skin)
            ball((d*.09,-.212,h+.007),(.02,.017,.011 if frame==19 else .032),dark)
            limb((d*.054,-.204,h+.071),(d*.123,-.184,h+.072),.012,hair)
            if i in (1,7):
                ball((.095*d,-.22,h+.014),(.086,.016,.068),dark)
                ball((.095*d,-.229,h+.014),(.068,.015,.05),"485761")
            if i in (0,7):
                limb((.189*d,-.091,h-.058),(.095*d,-.168,h-.171),.045,hair)
            if i in (2,4):
                ball((d*.25,0,h),(.059,.101,.101),white if i==2 else dark)
                ball((d*.29,0,h),(.028,.066,.067),dark)
        if i in (0,7):
            ball((0,-.13,h-.172),(.147,.084,.098),hair)
        limb((-.043,-.207,h-.102),(.043,-.207,h-.102),.011,"712c28")
        if i in (0,1,2,5):
            for j in range(12):
                t=j*m.pi/6
                ball((.165*m.cos(t),.16*m.sin(t),h+.213+.02*m.cos(5*t)),(.094,.088,.105),hair)
        if i==5:
            ball((0,.1,h+.328),(.147,)*3,hair)
        if i in (2,3,4):
            ball((0,.2,h+.168),(.116,)*3,hair)
            limb((0,.24,h+.17),(.06*m.sin(phase),.363,h-.29),.108,hair)
        if i==6:
            ball((0,0,h+.18),(.26,.246,.173),white)
            ball((0,-.224,h+.133),(.244,.188,.033),white)
bpy.ops.render.render(write_still=True)
