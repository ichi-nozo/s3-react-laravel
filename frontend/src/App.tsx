import React, { useCallback, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";

function App() {
  // const [fileName, setFileName] = useState("");
  // const [fileUrl, setFileUrl] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const [isLoading, setIsLoading] = useState(false);
  // const s3Client = new S3Client({
  //   region: import.meta.env.VITE_AWS_REGION,
  //   credentials: {
  //     accessKeyId: import.meta.env.VITE_AWS_ACCESS_KEY_ID,
  //     secretAccessKey: import.meta.env.VITE_AWS_SECRET_ACCESS_KEY,
  //   },
  // });

  // アップロード処理を含むonDrop関数を修正
  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    setIsLoading(true);
    const file = acceptedFiles[0];

    try {
      // 署名付きURLの取得
      const presignedUrlResponse = await fetch(
        "http://127.0.0.1:8000/api/generate-presigned-url",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            file_name: file.name,
            content_type: file.type,
          }),
        }
      );

      const { upload_url, s3_key } = await presignedUrlResponse.json();

      console.log("upload_url", upload_url);
      console.log("s3_key", s3_key);
      // console.log("content_type(from server)", content_type);
      // console.log("file.type", file.type);

      // アップロード処理
      await fetch(upload_url, {
        method: "PUT",
        body: file,
        // headers: {
        //   "Content-Type": file.type,
        // },
      });

      console.log("アップロード完了:", file.type);

      console.log("Upload successful");
      setIsLoading(false);
    } catch (e) {
      console.error(e);
      setIsLoading(false);
    }
  }, []);

  const { getRootProps, getInputProps } = useDropzone({
    onDrop,
  });

  const fileUpload = () => {
    if (inputRef.current == null) return;
    inputRef.current.click();
  };

  const onFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files == null) return;
    console.log(event.target.files[0]);
  };

  /**
   * ファイルを取得
   * @param file ファイル
   */
  // const getFile = async (file: File) => {
  //   const { Body } = await s3Client.send(
  //     new GetObjectCommand({
  //       Bucket: import.meta.env.VITE_AWS_BUCKET_NAME,
  //       Key: file.name,
  //     })
  //   );
  //   await outputFile(Body);
  // };

  /**
   * ファイルを出力
   * @param Body ファイルのボディ
   */
  // const outputFile = async (Body: GetObjectCommandOutput["Body"]) => {
  //   const blob = await Body?.transformToByteArray();
  //   const url = URL.createObjectURL(new Blob([blob]));
  //   setFileUrl(url);
  // };

  return (
    <div className="App">
      <div className="flex justify-center items-center h-screen">
        {isLoading ? (
          <h1>アップロード中・・・</h1>
        ) : (
          <div className="flex flex-col gap-4">
            <div
              className="rounded shadow-lg w-1/2"
              style={{ maxWidth: "400px", minWidth: "300px" }}
            >
              <div className="flex justify-center">
                <div className="my-8 flex justify-center grid">
                  <h1 className="font-bold text-gray-500 col-span-3 text-center">
                    動画アップロード
                  </h1>
                  <div className="text-gray-500 col-span-3 text-center mt-2 mb-4 text-xs">
                    MP4の動画ファイルを選択
                  </div>
                  <div
                    className="border-dashed border-2 border-gray-500 grid flex justify-cente p-4 mb-2 cursor-pointer"
                    style={{ minWidth: "200px" }}
                    {...getRootProps()}
                  >
                    <input {...getInputProps()} />
                    <div className="container flex justify-center mb-2"></div>
                    <div className="container flex justify-center text-xs text-gray-500">
                      <p>ここにドラッグ＆ドロップしてね</p>
                    </div>
                  </div>
                  <div className="col-span-3 text-center my-1 text-gray-500">
                    または
                  </div>
                  <div className="col-span-3 flex justify-center w-full">
                    <button
                      onClick={fileUpload}
                      className="bg-blue-500 rounded text-white font-bold py-2 px-4 w-full"
                    >
                      ファイルを選択
                    </button>
                    <input
                      type="file"
                      className="hidden"
                      accept=".mp4"
                      ref={inputRef}
                      onChange={onFileInputChange}
                    />
                  </div>
                </div>
              </div>
            </div>
            {/* <div>
              <img src={fileUrl} alt="file" />
              <input
                className="border-2 border-gray-500 rounded p-2"
                type="text"
                name="fileName"
                id="fileName"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
              />
              <button onClick={() => getFile(new File([], fileName))}>
                Get File
              </button>
            </div> */}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
