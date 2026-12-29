import glob
css=open('src/style.css',encoding='utf-8').read()
js='\n'.join(open(f,encoding='utf-8').read() for f in sorted(glob.glob('src/0*.js')))
html=f'''<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>El Gato Negro — Sistema de pedidos y ventas (demo)</title>
<meta name="claude:search" content="Aplicación demo de punto de venta para El Gato Negro, con interfaces para administración, mozo, cocina y caja. Identidad visual en crema cálido, azul petróleo y terracota.">
<style>
{css}
</style>
</head>
<body>
<div id="app"></div>
<div id="modal"></div>
<div id="toast" role="status" aria-live="polite"></div>
<div id="printroot"></div>
<script>
{js}
</script>
</body>
</html>
'''
open('index.html','w',encoding='utf-8').write(html)
print(len(html))
