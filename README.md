# 快乐学习岛 · Happy Island

基于 **React + TypeScript + Vite + PWA** 构建的模块化儿童学习 Web 应用，支持按需懒加载与离线缓存，通过 **GitHub + Vercel** 实现推送即上线。

## 核心架构特点

- **首屏极速加载**：384 KB 汉字笔顺数据（`public/data/hz-stroke.json`）与 47 个音标音频（`public/audio/phonics/*.m4a`）全部外置并按需加载，8 大学习岛通过 `React.lazy()` 自动代码分包。
- **插件化无限扩展**：每个学习岛是 `src/modules/<id>/` 下的独立目录，互不耦合。新增功能时完全不用担心文件体积膨胀。
- **PWA 离线缓存**：支持 iPad / 手机「添加到主屏幕」，首次加载过的页面、笔顺数据与音标音频会常驻本机缓存，跨境网络下也能秒开并静默自动更新。

## 本地开发

```bash
npm install
npm run dev
```

构建与类型检查：

```bash
npm run typecheck
npm run build
npm run preview
```

## 如何快速新增一个学习岛（如第 9 个模块）

1. 在 `src/modules/<新模块名>/index.tsx` 中编写标准 React 组件（音频/图片放 `public/` 按需加载）。
2. 在 `src/modules/registry.ts` 的 `ISLAND_MODULES` 数组中追加一条配置：

```ts
{
  id: 'poetry',
  title: '古诗词小岛',
  subtitle: '必背古诗 · 朗读 · 飞花令',
  icon: '🎋',
  colors: ['#FFF3D6', '#FFD580'],
  component: lazy(() => import('./poetry')),
}
```

3. `git push` 推送到 GitHub，Vercel 约 30 秒自动上线，国内孩子打开同一个链接即可看到新模块。

## 部署到 Vercel 与国内免代理访问

1. 将本目录推送到你的 GitHub 仓库。
2. 在 Vercel 导入该仓库（自动识别为 Vite 项目，直接点击 Deploy）。
3. **国内免代理访问**：在 Vercel 项目 **Settings → Domains** 中绑定一个自定义域名（如 `.top` / `.fun` / `.com`），即可供国内手机/iPad 无需代理直接打开，并建议添加到主屏幕作为 App 使用。
