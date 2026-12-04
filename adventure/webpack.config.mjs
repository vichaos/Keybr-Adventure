import { resolve } from "node:path";

export default {
  mode: "production",
  target: "web",
  context: import.meta.dirname,
  entry: "./app.mjs",
  output: {
    path: resolve(import.meta.dirname, "../build/adventure"),
    filename: "app.js",
    assetModuleFilename: "[name][ext]",
    publicPath: "auto",
    clean: true,
  },
  module: {
    rules: [
      {
        test: /\.(ts|tsx)$/,
        type: "javascript/auto",
        loader: "ts-loader",
        options: {
          configFile: resolve(
            import.meta.dirname,
            "../packages/tsconfig-template-dom.json",
          ),
          transpileOnly: true,
          compilerOptions: {
            allowImportingTsExtensions: false,
            target: "es2024",
            module: "esnext",
            moduleResolution: "bundler",
            jsx: "react-jsx",
          },
        },
      },
      { test: /\.(data|mp3)$/, type: "asset/resource" },
      // Core workspace entry points also export components for the classic UI.
      { test: /\.(less|jpg|svg)$/, loader: "null-loader" },
    ],
  },
  performance: { hints: false },
};
