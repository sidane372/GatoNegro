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

Route::get('/ui/mockup/{asset}', function ($asset) {
    $types = ['styles.css' => 'text/css', 'demo.js' => 'application/javascript', 'app.js' => 'application/javascript'];
    abort_unless(isset($types[$asset]), 404);

    return response()->file(base_path('ui/mockup/'.$asset), ['Content-Type' => $types[$asset]]);
})->where('asset', 'styles\.css|demo\.js|app\.js');
