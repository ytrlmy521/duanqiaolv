const Taro = {
  request: jest.fn(),
  login: jest.fn(),
  navigateTo: jest.fn(),
  redirectTo: jest.fn(),
  reLaunch: jest.fn(),
  navigateBack: jest.fn(),
  getCurrentPages: jest.fn(() => [{}, {}]),
  uploadFile: jest.fn(),
  requestPayment: jest.fn(),
  createCameraContext: jest.fn(() => ({
    takePhoto: jest.fn()
  })),
  chooseImage: jest.fn(),
  showToast: jest.fn(),
  useRouter: jest.fn(() => ({
    params: {
      id: "as_1"
    }
  })),
  getCurrentInstance: jest.fn(() => ({
    router: { params: {} }
  })),
  useLaunch: (callback: () => void | Promise<void>) => {
    void callback();
  },
  useDidShow: (callback: () => void | Promise<void>) => {
    void callback();
  }
};

export default Taro;
