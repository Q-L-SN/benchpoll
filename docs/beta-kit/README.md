# BenchPoll public beta kit

The profile banner reads “Believe in benchmarks. Question the selection.” The link preview shows a large horizontal BenchPoll logo on yellow, framed by hands holding puzzle pieces. The gallery includes the puzzle and potion designs. [Link preview gallery](share-previews/) · [English posts and image descriptions](english.md) · [中文文案及配图说明](chinese.md) · [Download the kit](BenchPoll-Beta-20261129.zip)

| Use | Artwork |
| --- | --- |
| X profile header, 1500 × 500 | [Upload this banner](../../public/assets/beta-20261129/profile-banner.png) · [Mobile preview](x-profile-mobile-preview.png) · [Desktop preview](x-profile-desktop-preview.png) |
| Link preview, 1200 × 630 | [Share card](../../public/assets/beta-20261129/share-card.png) |
| Start with public weights | [Coding · General](../../public/assets/beta-20261129/coding-public.png) |
| Show the effect of one change | [Personal ranking](../../public/assets/beta-20261129/coding-personal.png) |
| Show the same draft at phone width | [Mobile composition](../../public/assets/beta-20261129/coding-mobile.png) |
| Explain a missing measurement | [Mobile score evidence](../../public/assets/beta-20261129/coding-evidence.png) |

The banner centers the two phrases on separate lines. The mobile and desktop previews simulate X’s navigation buttons and overlapping profile avatar. Each link preview combines a generated illustration or photographic-style background with the official BenchPoll SVG. The black or white logo is selected for contrast against each background. Chromium captured the four product images from the public Coding scene on November 29, 2026, using a temporary guest draft for the personal views. The product images show how changing a benchmark weight affects a ranking and how to inspect the evidence for a score. [Capture details](capture.json) · [Coding scene](https://benchpoll.com/3/1)

The earlier materials included the homepage’s “Define Super Intelligence, democratically.” headline, its beta invitation, a shared 1200 × 630 link preview, and a wide “Trust benchmarks. Question the selection.” banner. The October packaging scripts describe channel drafts for X, Reddit and Product Hunt and four product screenshots. The exported October kit was stored outside this checkout. The August release contains twelve earlier UI explorations. [Previous share card](https://github.com/Q-L-SN/benchpoll/blob/89906247aaabe45b0ff62d696c5694f2958f66ff/public/assets/benchpoll-social-si-20261102.png) · [October packaging script](../../scripts/package-launch-kit.mjs) · [August gallery](https://github.com/Q-L-SN/benchpoll/releases/tag/benchpoll-ui-v4-20260809)

To render the brand art, run `node scripts/build-social-card.mjs`. To take fresh product images, run `node scripts/capture-beta-promo.mjs` and review its output in `artifacts/beta-capture/`. The ranking data can change between captures. To check the approved images and rebuild the portable archive, run `python scripts/package-beta-kit.py` with Pillow installed.

## 中文

账号横幅写着 “Believe in benchmarks. Question the selection.”。分享图中央是水平排布的黑色 BenchPoll 标志和字标，四只手拿着拼图围在黄色背景的四角。图库还收录了基准拼图和魔药梗图。[分享图图库](share-previews/) · [中文发布文案](chinese.md) · [下载宣传包](BenchPoll-Beta-20261129.zip)

账号横幅将两句话分为上下两行，整体居中。两张预览图分别模拟手机导航按钮和电脑端头像覆盖横幅时的效果。分享图的手和拼块由生图模型绘制，中央标志取自官方 SVG，按每张图的背景明暗选用黑色或白色。四张产品图来自 2026 年 11 月 29 日的线上浏览器实拍，可以看到 Coding 权重调整前后的差异，以及每个模型的分数依据。[上传用横幅](../../public/assets/beta-20261129/profile-banner.png) · [手机效果模拟](x-profile-mobile-preview.png) · [电脑效果模拟](x-profile-desktop-preview.png) · [实拍记录](capture.json)

此前能确认的资料包括首页主标语和公测邀请、网站分享卡、这次提供的长横幅，以及 10 月的中英定位文档。旧打包脚本还记录了 X、Reddit、Product Hunt 文案和四张产品截图，导出的旧整包位于仓库之外。GitHub 上另有 12 张 8 月的界面探索图。[以往定位文档](../product-positioning.md) · [旧发布脚本](../../scripts/package-launch-kit.mjs) · [历史图库](https://github.com/Q-L-SN/benchpoll/releases/tag/benchpoll-ui-v4-20260809)
