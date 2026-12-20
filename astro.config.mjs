import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// GitHub Pages で公開するときは環境変数で site と base を渡す。
// 例: SITE=https://<user>.github.io BASE=/<repo> npm run build
// (.github/workflows/deploy.yml が自動で設定する)
export default defineConfig({
  output: 'static',
  site: process.env.SITE || undefined,
  base: process.env.BASE || '/',
  trailingSlash: 'always',
  // sitemap-index.xml を作る(site があるときだけ。手元で SITE なしにビルドすると作らない)。
  // 検索エンジンに知らせるのは、読むページ(トップ、おすすめの順番、分野、記事)だけ。クイズ・練習場・設定・検索・復習は入れない
  integrations: [
    sitemap({
      filter: (page) => !/\/(quiz|practice|settings|search|review)\/$/.test(page),
    }),
  ],
  markdown: {
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark' },
    },
  },
});
