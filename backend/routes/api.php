<?php

use App\Http\Controllers\S3UploadController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');


//署名つきのURLを発行
Route::post('/generate-presigned-url', [S3UploadController::class, 'generatePresignedUploadUrl']);


//CSRFトークンを取得
Route::get('/csrf-token', [S3UploadController::class, 'csrfToken']);

//ファイルアップロード（未使用）
Route::post('/upload', [S3UploadController::class, 'uploadWithPresignedUrl']);

//ファイルアップロード（未使用）
Route::post('/simple-upload', [S3UploadController::class, 'simpleImageUpdate']);

