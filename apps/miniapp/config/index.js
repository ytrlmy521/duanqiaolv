const { defineConfig } = require("@tarojs/cli");
const path = require("path");

module.exports = defineConfig({
  projectName: "chuangjian-miniapp",
  date: "2026-06-13",
  designWidth: 375,
  deviceRatio: {
    375: 2
  },
  sourceRoot: "src",
  outputRoot: "dist",
  plugins: [],
  // API 基址：构建期注入。缺省指向开发机局域网 IP（手机与电脑同网段，
  // 真机可达 Prism Mock）。需切换时：TARO_APP_API_BASE=http://x.x.x.x:4010 npm run build:weapp
  defineConstants: {
    "process.env.TARO_APP_API_BASE": JSON.stringify(
      process.env.TARO_APP_API_BASE || "http://10.0.63.34:8880"
    )
  },
  alias: {
    "@": path.resolve(__dirname, "..", "src")
  },
  framework: "react",
  compiler: {
    type: "webpack5",
    prebundle: {
      enable: false
    }
  },
  mini: {
    postcss: {
      pxtransform: {
        enable: true,
        config: {}
      },
      url: {
        enable: true,
        config: {
          limit: 1024
        }
      },
      cssModules: {
        enable: false,
        config: {
          namingPattern: "module",
          generateScopedName: "[name]__[local]___[hash:base64:5]"
        }
      }
    }
  }
});
