<?php

use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Web Routes
|--------------------------------------------------------------------------
|
| Here is where you can register web routes for your application. These
| routes are loaded by the RouteServiceProvider and all of them will
| be assigned to the "web" middleware group. Make something great!
|
*/

Route::get('/', function () {
    return view('welcome');
});

// Demo V2 aislado: no accede a la base de datos operativa.
Route::get('/ui/mockup', function () {
    return response()->file(base_path('ui/mockup/index.html'));
});

Route::get('/ui/mockup/index.html', function () {
    return response()->file(base_path('ui/mockup/index.html'));
});

// Inventario V3: demo independiente, conserva el POS V2 y su almacenamiento.
Route::get('/ui/mockup/v3/{asset?}', function ($asset = 'index.html') {
    $types = ['index.html' => 'text/html', 'v3.css' => 'text/css', 'inventory.js' => 'application/javascript', 'app.js' => 'application/javascript'];
    abort_unless(isset($types[$asset]), 404);

    return response()->file(base_path('ui/mockup/v3/'.$asset), ['Content-Type' => $types[$asset]]);
})->where('asset', 'index\.html|v3\.css|inventory\.js|app\.js');

Route::get('/ui/mockup/{asset}', function ($asset) {
    $types = ['styles.css' => 'text/css', 'demo.js' => 'application/javascript', 'app.js' => 'application/javascript'];
    abort_unless(isset($types[$asset]), 404);

    return response()->file(base_path('ui/mockup/'.$asset), ['Content-Type' => $types[$asset]]);
})->where('asset', 'styles\.css|demo\.js|app\.js');
