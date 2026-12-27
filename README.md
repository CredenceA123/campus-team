# 介休一中校园漫游

从接力版 25 建立。安装 Node.js 后在仓库根目录执行以下命令即可生成离线网页，无需安装依赖。

    node work/build.cjs

用 Edge 或 Chrome 打开 outputs/介休一中·校园漫游.html。Windows 也可以用 work/build.ps1 构建。

## 校园破坏沙盒

运行 `node work/build.cjs` 后执行 `启动平台.cmd`，在本机打开 http://127.0.0.1:8787/game/ 。进入室外后按 F6，或在 C 键设置里的「校园沙盒」切换。瞄准建筑并按住左键发射，F6 返回漫游，再次开启可恢复现场。F7 清空，刷新后不保存。

网页采用着色器裁剪和轻量碎块动画，每局最多保留 48 处缺口（含连锁），地面与独立教室不参与。UE5 使用独立的分块、物理碰撞与楼板翻落，操作和场景范围见 [UE 说明](UE/README.md)。

网页验证使用 `node work/destruction-check.cjs`，需要 Playwright 和 Chrome，登记数据写入临时目录。UE 打包后用 `work/test-jiezi.ps1 -Build <Windows目录>` 验证跨区域破坏与恢复。

## 篮球动作

按 M 选择篮球场，用跟随视角观察全身。按 B 开始或停止运球，按 X 切换组合、体前、胯下、背后和犹豫步。WASD 移动，Shift 加速。按 K 切换单手、双手、战斧和大风车，在球场内按 J 助跑扣篮，落地后继续运球。触屏点左上角选动作，右侧执行。空格仍为普通跳跃。

动作由 work/basketball.js 在网页中实时计算。运行 node work/basketball-check.cjs 检查篮球落点、换手、触控和各球场的扣篮。

## 三人协作

建议每人认领一个任务，先在群里说好修改范围。场景建模和道路绿化都在 work/scene.js，尽量分区域修改。漫游控制在 work/play.js，界面在 work/page.html。生成的网页、模型和安装包不进 Git，交付时另行分享。references 中的参考图仅供项目组使用。

每人在自己的电脑上配置提交姓名和邮箱。每个任务从最新的 main 开一个分支，示例中的分支名按任务替换。

    git switch main
    git pull --ff-only
    git switch -c feat/garden

修改后重新构建，打开页面检查。确认文件列表，只暂存本次修改。

    git status
    git add work/scene.js
    git commit -m "调整花园步道"
    git push -u origin feat/garden

在远程仓库发起合并请求，请另一人检查后合入 main。遇到冲突时一起确认双方的改动，避免强制推送。

## 测试和模型导出

安装 Edge，运行 npm ci，再依次运行 node work/walk-check.cjs 和 node work/motion-check.cjs。用 node work/views.cjs 生成预览图。需要 Blender 工程时，先运行 node work/glb.cjs 和 node work/valid.cjs，再执行 blender -b --factory-startup -P work/blend.py。重新生成会覆盖输出目录中的同名模型，手工编辑前请另存副本。

## 上线与运维

线上网站使用腾讯云 EdgeOne Pages（Makers）+ Node 云函数 + Blob，地址是 `https://jxyz-campus.top/`。
部署、域名/DNS、HTTPS、管理员后台和 exe 发布请看 [docs/运维接手手册.md](docs/运维接手手册.md)。
`platform/README.md` 描述的是旧的本地 Node 原型，不再是线上服务。
