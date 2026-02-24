<?php

use App\Http\Controllers\S3UploadController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});


// //署名つきのURLを発行
// Route::post('/api/generate-presigned-url', [S3UploadController::class, 'generatePresignedUploadUrl']);


// //CSRFトークンを取得
// Route::get('/api/csrf-token', [S3UploadController::class, 'csrfToken']);

// //ファイルアップロード（未使用）
// Route::post('/api/upload', [S3UploadController::class, 'uploadWithPresignedUrl']);