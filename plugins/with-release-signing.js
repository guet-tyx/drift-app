/**
 * prebuild：release 签名注入 config plugin（幂等固化）。
 *
 * 背景：/android 由 `expo prebuild` 生成且被 gitignore，任何对 android/app/build.gradle
 * 的手改都会在 `prebuild --clean` 后丢失。因此 release 签名必须固化到 config plugin：
 *   1. 在 signingConfigs{} 注入 release{}（凭据读 DRIFT_RELEASE_* 环境变量，
 *      默认指向 android/release.keystore；上架前替换为正式证书）
 *   2. release buildType 的 signingConfig 从 debug 切到 release
 *   3. 幂等：模板内已含 `signingConfig signingConfigs.release` 则跳过
 *
 * 凭据来源：process.env（可用 .env / .env.local 提供，见 .env.example）
 */
const { withAppBuildGradle } = require("@expo/config-plugins");

// keystore 放项目根目录（android/ 会被 prebuild 整体重建），build.gradle 里 file() 相对 android/app/
const RELEASE_STORE_FILE = process.env.DRIFT_RELEASE_STORE_FILE ?? "../../release.keystore";
const RELEASE_STORE_PASSWORD = process.env.DRIFT_RELEASE_STORE_PASSWORD ?? "drift-release";
const RELEASE_KEY_ALIAS = process.env.DRIFT_RELEASE_KEY_ALIAS ?? "drift-release";
const RELEASE_KEY_PASSWORD = process.env.DRIFT_RELEASE_KEY_PASSWORD ?? "drift-release";

/** 注入到 signingConfigs{} 尾部的 release 签名块（8 空格缩进，与 debug{} 对齐） */
const RELEASE_BLOCK = [
  "        release {",
  `            storeFile file('${RELEASE_STORE_FILE}')`,
  `            storePassword '${RELEASE_STORE_PASSWORD}'`,
  `            keyAlias '${RELEASE_KEY_ALIAS}'`,
  `            keyPassword '${RELEASE_KEY_PASSWORD}'`,
  "        }",
].join("\n");

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let contents = cfg.modResults.contents;

    // 幂等：已切到 release 签名即视为已配置
    if (contents.includes("signingConfig signingConfigs.release")) {
      return cfg;
    }

    // 1) 在 debug 签名块之后、signingConfigs{} 收尾处插入 release{}
    const anchor =
      /(\n            keyPassword 'android'\n        \}\n)(\s*\}\n    buildTypes \{)/;
    if (!anchor.test(contents)) {
      console.warn(
        "[with-release-signing] 未匹配到 debug 签名块（Expo 模板可能已变），跳过 release 签名注入",
      );
      return cfg;
    }
    contents = contents.replace(anchor, (m, p1, p2) => `${p1}${RELEASE_BLOCK}\n${p2}`);

    // 2) release buildType → signingConfigs.release
    contents = contents.replace(
      /(\brelease \{[^}]*?)signingConfig signingConfigs\.debug/,
      (m, p1) => `${p1}signingConfig signingConfigs.release`,
    );

    cfg.modResults.contents = contents;
    return cfg;
  });
};