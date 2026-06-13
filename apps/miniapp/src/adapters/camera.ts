import Taro from "@tarojs/taro";

export const camera = {
  context: () => Taro.createCameraContext(),
  takePhoto: (context: ReturnType<typeof Taro.createCameraContext>) =>
    new Promise<string>((resolve, reject) => {
      context.takePhoto({
        quality: "high",
        success: (result: { tempImagePath: string }) => resolve(result.tempImagePath),
        fail: reject
      });
    }),
  chooseFromAlbum: () =>
    Taro.chooseImage({
      count: 9,
      sourceType: ["album"]
    }).then((result: { tempFilePaths: string[] }) => result.tempFilePaths)
};
