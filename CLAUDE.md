# 钢翼先锋 Iron Vanguard

three.js r184 第三人称机甲游戏,无打包器。`site/` 是源码,`wechat/` 是微信小游戏外壳(复用 `site/`),`android/` 是 APK 外壳。通用规则见 `../CLAUDE.md`。

查资料用搜索,不要整份读:机制与数值在 `README.md`(按 vN 或系统名找标题),历史教训在 `../notes/mech_arena.md`(改某个系统前先搜它的名字)。

## 验证

`tools/regress.mjs` 自带服务器和无头 Chrome。这里的规则优先于 README「Regression test」一节里"每次提交前都跑"的写法。

- 改动期间:`node tools/regress.mjs --steps sweep --only <关卡>`;界面改动用 `--steps ui,layout`,触屏用 `phone`,地图或特效的增删用 `leak`。
- 全部改完:`node tools/regress.mjs` 一次。
- 这次就要发布:先 `python build_dist.py`,最后那一次改为 `node tools/regress.mjs --target dist`,不必 dev 和 dist 各跑一遍。
- 碰到微信会用到的代码:在 `wechat/` 里 `node build.mjs`,再跑相关的 `test-*.mjs`。
- 平衡:只有新关卡、新头目或改了数值才测,只测那一关:`--balance --runs 6 --only <关卡>`(两套配装共 12 局)。最多调一次数值、复测一次,然后报告结果。单局胜负波动很大,几局不能说明问题。
- 手感、真机、声音测不了,在结尾说明,留给用户。

## 容易做错的地方

- kit 模型正面是 −Z。
- `site/` 模块带 `?v=N` 引用,新模块要加进 `build_dist.py` 的 `MODULES`;它的打包器不支持 `import { A as B }`,也只认 `export const` 里的第一个名字。
- 模块级常量、`G.*` / `run.*` 字段、武器 `type`、Kit 和材质名,加之前先 grep 查重。
- 新增界面文字用 `T_()`,并在 `site/i18n_en.js` 补英文。微信 HUD 会丢掉不含中文的横幅标题。
- 不要在关卡代码里 dispose 几何体,`scene.remove()` 即可,`clearWorld()` 会统一释放。
- 目标的碰撞盒不能盖住它的命中点,否则打不到。
- 页面里手动测试前先给窗口真实尺寸(`resize_window`),宽度为 0 时瞄准点是 NaN,数据全废。
- `kit.glb` 全量构建约 40 分钟,放后台跑;`parts.glb` 只要几秒。迭代模型时单独构建那一个 Kit。
- APK 只在主工作区打包,签名密钥在 git 忽略的 `android/keystore/`,换目录打包会生成新密钥。

## 发布

- 网页:`node tools/pages.mjs` 生成 `docs/`,提交并推送。不要再把 `dist/index.html` 复制到 `docs/`,会丢掉预告片和预加载。
- Artifact:`python build_dist.py` 后,用 `dist/artifact.html` 更新 README 顶部的那个链接。
- 微信:`wechat/ci.mjs`,步骤见 `wechat/README.md`。正式发布只有用户本人能做。
