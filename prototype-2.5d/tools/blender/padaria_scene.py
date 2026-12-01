"""
Cena de luz da Padaria para o Blender (Cycles) — gera o mapa de luz do chão.

Uso (Blender 4.x/5.x, interface em qualquer idioma):
  blender -b -P tools/blender/padaria_scene.py -- <pasta-com-fundo.png> <saida.exr>
ou cole no editor de texto do Blender. Coordenadas do jogo (three.js: x, y para cima, z para a câmera)
são convertidas para o Blender (z para cima) por B().

Depois: python tools/blender/compose_floor.py <saida.exr> public/assets/stages/painted/padaria
"""
import bpy, math, os, sys

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
D = argv[0] if argv else os.path.dirname(bpy.data.filepath)
OUT = argv[1] if len(argv) > 1 else os.path.join(D, 'chao-luz.exr')

for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
col = bpy.data.collections.new('Padaria'); sc.collection.children.link(col)
def B(x, y, z): return (x, -z, y)
def node(nt, idn): return next(n for n in nt.nodes if n.bl_idname == idn)
def mat(name, color, img=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; bsdf = node(nt, 'ShaderNodeBsdfPrincipled')
    bsdf.inputs[0].default_value = (*color, 1); bsdf.inputs['Roughness'].default_value = 0.85
    if img:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(img, check_existing=True)
        nt.links.new(t.outputs[0], bsdf.inputs[0])
    return m
def add(obj, m=None):
    for c in obj.users_collection: c.objects.unlink(obj)
    col.objects.link(obj)
    if m: obj.data.materials.clear(); obj.data.materials.append(m)
    return obj
def box(name, x, z, w, d, h, m):
    bpy.ops.mesh.primitive_cube_add(size=1); b = bpy.context.object; b.name = name
    b.scale = (w, d, h); b.location = B(x, h / 2, z); return add(b, m)

# chão 48 x 24 (jogo: x -24..24, z -14..10) — mesmo tamanho do plano bakedFloor do paintedStage.ts
bpy.ops.mesh.primitive_plane_add(size=1); f = bpy.context.object; f.name = 'Chao'
f.scale = (48, 24, 1); f.location = B(0, 0, -2); bpy.ops.object.transform_apply(scale=True)
add(f, mat('ChaoBranco', (0.8, 0.8, 0.8)))
# parede pintada (rebate a cor da pintura no chão)
W = 33; H = W * 838 / 2240
bpy.ops.mesh.primitive_plane_add(size=1); w = bpy.context.object; w.name = 'Fundo'
w.rotation_euler = (math.pi / 2, 0, 0); w.scale = (W, H, 1); w.location = B(0, -0.08 + H / 2, -14.0)
bpy.ops.object.transform_apply(rotation=True, scale=True)
add(w, mat('FundoPintado', (1, 1, 1), os.path.join(D, 'fundo.png')))
for sx in (-1, 1):
    bpy.ops.mesh.primitive_plane_add(size=1); e = bpy.context.object
    e.rotation_euler = (math.pi / 2, 0, 0); e.scale = (16, H, 1); e.location = B(sx * (W / 2 + 8), -0.08 + H / 2, -14.0)
    add(e, mat('ParedeQuente', (0.55, 0.36, 0.28)))
madeira = mat('Madeira', (0.35, 0.2, 0.1))
# balcão atrás do plano da parede: só projeta sombra de contato no chão
box('Balcao', 0.15, -14.4, 28.9, 0.8, 1.86, mat('BalcaoVerde', (0.45, 0.6, 0.45)))
# objetos recortados (x, z, altura, largura) — mesmos do layout da padaria
for n, x, z, h, wd in [('Mesinha', -8.2, -5, 1.5, 1.98), ('PrateleiraPaes', 12.8, -6.5, 2.6, 1.61),
                       ('VitrineBolo', 8.6, -5.2, 1.5, 1.19), ('SacosFarinha', -13, -4.2, 1.0, 1.40),
                       ('Vaso', -15.5, -6.5, 2.0, 1.57), ('Caixote', 15.2, -3.6, 0.9, 1.17)]:
    box(n, x, z, wd * 0.85, 1.0 if n == 'Mesinha' else 0.65, h * 0.92, madeira)
# luminárias pendentes nas posições das lâmpadas pintadas
for i, x in enumerate((-7.93, -0.09, 8.61, 15.83)):
    L = bpy.data.lights.new(f'Luminaria{i}', 'SPOT'); L.energy = 1400; L.color = (1.0, 0.72, 0.42)
    L.spot_size = math.radians(78); L.spot_blend = 0.85; L.shadow_soft_size = 0.35
    o = bpy.data.objects.new(f'Luminaria{i}', L); o.location = B(x, 7.2, -11.8); col.objects.link(o)
# sol da janela (esquerda): sombras para a direita
S = bpy.data.lights.new('SolJanela', 'SUN'); S.energy = 1.6; S.color = (1.0, 0.78, 0.5); S.angle = math.radians(4)
s = bpy.data.objects.new('SolJanela', S); s.rotation_euler = (0, math.radians(-50), math.radians(-12)); col.objects.link(s)
wld = sc.world or bpy.data.worlds.new('W'); sc.world = wld; wld.use_nodes = True
bg = node(wld.node_tree, 'ShaderNodeBackground'); bg.inputs[0].default_value = (0.32, 0.24, 0.2, 1); bg.inputs[1].default_value = 0.35

# bake: só a luz (direta + indireta), sem a cor do material
img = bpy.data.images.new('ChaoLuz', 2048, 1024, float_buffer=True)
nt = f.data.materials[0].node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.nodes.active = t
for o in bpy.context.view_layer.objects: o.select_set(False)
f.select_set(True); bpy.context.view_layer.objects.active = f
sc.cycles.samples = 192
sc.render.bake.use_pass_direct = True; sc.render.bake.use_pass_indirect = True; sc.render.bake.use_pass_color = False
sc.render.bake.margin = 8
bpy.ops.object.bake(type='DIFFUSE')
img.filepath_raw = OUT; img.file_format = 'OPEN_EXR'; img.save()
print('mapa de luz salvo em', OUT)
