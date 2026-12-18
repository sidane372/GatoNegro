import glob
css=open('src/style.css',encoding='utf-8').read()
js='\n'.join(open(f,encoding='utf-8').read() for f in sorted(glob.glob('src/0*.js')))
html=f'''<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>El Gato Negro — Sistema de pedidos y ventas (demo)</title>
<meta name="claude:search" content="Aplicación demo funcional de punto de venta para un restaurante llamado El Gato Negro: inicio de sesión por rol, mozo que registra pedidos por mesa, cocina con estados de preparación, caja con cobros y comprobantes, y panel de administración de catálogo, mesas, usuarios e historial de ventas. Estilo oscuro con dorado; similar a un sistema POS o de comandas.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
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
