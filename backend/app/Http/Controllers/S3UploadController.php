<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Aws\S3\S3Client;
use Illuminate\Container\Attributes\Log;
use Illuminate\Support\Facades\Storage;

class S3UploadController extends Controller
{

    public function simpleImageUpdate(Request $request)
    {
        if ($request->hasFile('image')) {
            $image = $request->file('image');
            $fileName = time() . '_' . $image->getClientOriginalName();

            $s3 = Storage::disk('s3');
            $result = $s3->putFileAs('', $image, $fileName);

            if ($result) {
                $imageUrl = $s3->url($result);
                return back()->with('status', 'アップロード成功: ' . $imageUrl);
            }
        }
    }


    public function generatePresignedUploadUrl(Request $request)
    {
        // バリデーション
        $request->validate([
            'file_name' => 'required|string',
            'content_type' => 'required|string',
        ]);

        try {
            $s3Client = new S3Client([
                'version' => 'latest',
                'region' => env('AWS_DEFAULT_REGION'),
                'credentials' => [
                    'key' => env('AWS_ACCESS_KEY_ID'),
                    'secret' => env('AWS_SECRET_ACCESS_KEY'),
                ],
            ]);

            $fileName = $request->input('file_name');
            $contentType = $request->input('content_type') ?: 'application/octet-stream';
            $targetPathS3 = 'uploads/' . date('Y/m/d') . '/' . uniqid() . '_' . $fileName;

            // PutObjectコマンドを作成（ContentTypeを含めない）
            $command = $s3Client->getCommand('PutObject', [
                'Bucket' => env('AWS_BUCKET'),
                'Key' => $targetPathS3,
            ]);

            // 署名付きリクエストを作成
            $presignedRequest = $s3Client->createPresignedRequest($command, '+15 minutes');

            // 署名付きURLを取得
            $presignedUrl = (string)$presignedRequest->getUri();

            return response()->json([
                'upload_url' => $presignedUrl,
                's3_key' => $targetPathS3,
                'content_type' => $contentType,
                'debug' => [
                    'note' => 'Content-Type NOT in signature - use XMLHttpRequest without Content-Type header',
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Failed to generate presigned URL',
                'message' => $e->getMessage(),
            ], 500);
        }
    }
}
