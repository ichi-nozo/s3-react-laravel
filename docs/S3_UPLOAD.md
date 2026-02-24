## S3 画像アップロード手順メモ

このドキュメントは、本リポジトリで「バックエンドで署名付きURLを生成し、フロントエンドから直接S3へアップロードする」ワークフローを再現・運用するためのメモです。

### 概要
- バックエンド（Laravel）が署名付きURL（Presigned URL）を発行
- フロントエンド（Reactなど）がそのURLへ直接 PUT してファイルを保存
- 署名に含めるヘッダ（例: Content-Type）に注意。署名に含めた場合はクライアントも同じヘッダを付ける必要がある

### 前提（確認事項）
- `.env` に AWS 関連が正しく設定されていること:
  - AWS_ACCESS_KEY_ID
  - AWS_SECRET_ACCESS_KEY
  - AWS_DEFAULT_REGION
  - AWS_BUCKET
- S3 バケットの CORS 設定
- 発行するアクセスキーが S3 に対する PutObject 権限を持っていること

---

### Laravel 側（署名付きURLを生成する例）
以下は `app/Http/Controllers/S3UploadController.php` にある `generatePresignedUploadUrl` の推奨例（ContentType を署名に含めるパターン）:

```php
use Aws\S3\S3Client;
use Illuminate\Http\Request;

public function generatePresignedUploadUrl(Request $request)
{
    $request->validate([
        'file_name' => 'required|string',
        'content_type' => 'required|string',
    ]);

    $s3Client = new S3Client([
        'version' => 'latest',
        'region' => env('AWS_DEFAULT_REGION'),
        'credentials' => [
            'key' => env('AWS_ACCESS_KEY_ID'),
            'secret' => env('AWS_SECRET_ACCESS_KEY'),
        ],
    ]);

    $fileName = $request->input('file_name');
    $contentType = $request->input('content_type', 'application/octet-stream');
    $targetPathS3 = 'uploads/' . date('Y/m/d') . '/' . uniqid() . '_' . $fileName;

    $command = $s3Client->getCommand('PutObject', [
        'Bucket' => env('AWS_BUCKET'),
        'Key' => $targetPathS3,
        'ContentType' => $contentType,
    ]);

    $presignedRequest = $s3Client->createPresignedRequest($command, '+15 minutes');
    $presignedUrl = (string) $presignedRequest->getUri();

    return response()->json([
        'upload_url' => $presignedUrl,
        's3_key' => $targetPathS3,
        'content_type' => $contentType,
    ]);
}
```

ポイント:
- 上記は `ContentType` を署名に含めるため、フロントは PUT 時に同じ `Content-Type` ヘッダを送信する必要があります。
- `ACL`（公開設定）やカスタムヘッダを署名に含める場合も同様にクライアントのリクエストを一致させる必要があります。

---

### フロントエンド（React / fetch）の例
バックエンドから受け取った `upload_url` に対して PUT で送信する例:

```js
async function uploadFileToS3(file) {
  const resp = await fetch('/api/generate-presigned-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ file_name: file.name, content_type: file.type }),
  });
  const { upload_url, s3_key, content_type } = await resp.json();

  const putResp = await fetch(upload_url, {
    method: 'PUT',
    headers: { 'Content-Type': content_type },
    body: file,
  });

  if (!putResp.ok) throw new Error('Upload failed: ' + putResp.statusText);

  return { s3_key };
}
```

注意:
- 署名に Content-Type を含めていない場合、クライアント側で `Content-Type` ヘッダを付けないほうが成功するケースがあります。これは署名の内容と実際のリクエストが一致する必要があるためです。

---

### S3 バケットの CORS 設定例
ブラウザから直接 PUT する場合は CORS を許可しておく必要があります。開発用の簡単な例:

```xml
<CORSConfiguration>
  <CORSRule>
    <AllowedOrigin>*</AllowedOrigin>
    <AllowedMethod>PUT</AllowedMethod>
    <AllowedMethod>POST</AllowedMethod>
    <AllowedMethod>GET</AllowedMethod>
    <AllowedHeader>*</AllowedHeader>
    <ExposeHeader>ETag</ExposeHeader>
    <MaxAgeSeconds>3000</MaxAgeSeconds>
  </CORSRule>
</CORSConfiguration>
```

本番では `AllowedOrigin` を適切に限定してください。

---

### IAM ポリシー（最小権限の例）

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:ListBucket"],
      "Resource": [
        "arn:aws:s3:::your-bucket-name",
        "arn:aws:s3:::your-bucket-name/uploads/*"
      ]
    }
  ]
}
```

`ListBucket` はバケット自体の ARN（`arn:aws:s3:::bucket-name`）に対して必要です。公開ACL を使う場合は `s3:PutObjectAcl` が必要になることがあります。

---

### トラブルシュート（チェックリスト）
- ブラウザのネットワークタブで CORS/403/400 を確認
- Laravel のログ: `storage/logs/laravel.log`
- `.env` の AWS_* が正しく読み込まれているか（`php artisan config:clear` を実行）
- S3 バケットの CORS が適切か
- 署名に含めたヘッダとクライアントが送っているヘッダが一致しているか
- 発行したアクセスキーの権限（IAM ポリシー）

---

### 検証コマンド（ターミナル）
- Laravel ログを監視:

```bash
tail -f storage/logs/laravel.log
```

- .env を再読み込みしてキャッシュクリア:

```bash
php artisan config:clear
php artisan cache:clear
```

- curl で presigned URL へ PUT（例）:

```bash
curl -X PUT -T ./path/to/file.jpg -H "Content-Type: image/jpeg" "<PRESIGNED_URL>"
```

---

### 今回成功した実際の流れ（メモ）
1. IAM ユーザーを外部（AWS コンソール）で作成してアクセスキーを発行
2. そのキーを `.env` に設定して Laravel の presign エンドポイントを呼ぶ
3. 返却された `upload_url` に対してブラウザ（fetch）で PUT を実行
4. S3 コンソールでファイル確認 → 成功

---

必要ならこのファイルをコミットするパッチを作成します。加えて、プロジェクトに合わせた具体的な `filesystems.php` 設定や IAM ポリシーの調整を一緒に行えます。ログや失敗時のレスポンスがあれば、さらに原因特定に踏み込めます。
