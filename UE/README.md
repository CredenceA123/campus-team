# 校园漫游与破坏沙盒

本机构建的 Windows 试玩版可放在 `outputs/Win/Windows/Campus.exe`。请保留旁边的 Campus 和 Engine 文件夹。工程使用 UE 5.9，进入游戏时才从构件表创建场景，在编辑器中需按 Play。

## 试玩

- 用鼠标转动视角，WASD 移动，空格跳跃，Home 返回楼前，Esc 退出。
- 沿台阶走进门厅。按 F6 进入沙盒，默认装备脉冲炮。按住左键连续发射，瞄准任一立面即可击穿。按 C 切回近距离工具后，瞄准右侧玻璃，准星出现 GLASS 后按左键击碎。沿左侧通道进入教室。
- 对准桌上的物件，按住鼠标右键抓取，Q/E 旋转，滚轮调距离。松开右键放下，按住右键时按左键投出。后排分块墙面也能击碎。
- 再按 F6 回到完整建筑。重进沙盒会恢复本次的破坏现场，按 F7 或退出游戏清空。F8 在均衡、极高、性能三档间切换。
- PageUp 和 PageDown 轮换校内位置。介子楼保留细分模型与门厅，其他区域使用 Campus.json 的简化外立面。道路、绿化、室内、曲面造型不与网页一一对应。主楼、端楼和附楼外壳、楼板、窗带及屋顶均可分块击穿。近距离工具另支持入口外侧 64 块玻璃、内侧 6 块隔断和 45 块墙面。地面保留。墙面细分，已落地的楼板和混凝土碎块可以继续击碎。楼板按距离分批脱落，刚体翻落时根据下缘扫过的区域触发下一层，最多再传播四次。属于游戏化的局部连锁，不模拟真实承重。桌面 9 个可投掷物件。混凝土和玻璃使用六种凸多面体碎片，金属保留条形刚体，按画质最多保留 72、180、360 块，现场不会跨进程保存。

## 重建与检查

在仓库根目录运行，需 Node.js、Playwright 和 Chrome。网页沿用原平台的登记逻辑。导出脚本使用项目内的本地测试环境。

1. `node work/build.cjs` 生成网页，`node work/walk-check.cjs` 验证移动。
2. `node work/campus-export.cjs` 从最终实例导出 UE 校园外围构件表，`node work/dual.cjs` 生成构件、楼名数据及网页截图。添加 `--check` 校验构件表。楼名字形取决于本机字体。
3. 可选运行 `blender -b --factory-startup --python-exit-code 1 -P work/jiezi_blend.py` 生成并回读 GLB，保留 Blender 源场景。导出限于介子楼区域的立方体构件，不含标牌纹理、树木等。
4. UE 直接读取 Content/Data，不依赖 Blender。网页缩放前的 (x,y,z) 映射为 UE 厘米坐标 100×(−z−43,x+30,y)。门厅及教室替换了原实心盒体，室内布置是原型设计。
5. 已附材质资源。需重新生成时，用 UnrealEditor-Cmd 打开 Campus.uproject，传入 `-run=pythonscript -script=<work/ue_materials.py 的绝对路径> -AllowCommandletRendering -RenderOffscreen -unattended`。
6. 编译 CampusEditor 和 Campus 的 Win64 Development 目标，使用 RunUAT BuildCookRun 打包。运行 `pwsh -File work/test-jiezi.ps1` 对打包版执行物理自测。测试不验证鼠标手感或帧率。

碎块和烟尘的生成脚本为 work/rubble.py。先在 Blender 后台运行以生成 FBX，再用 UE 的 Python 命令行运行同一脚本，导入网格并生成烟尘材质。资源已随工程提供。

三种整板与混凝土骨料材质由 work/slabs.py 生成，运行方式同上。板边使用不规则多圈网格，墙面采用分块移除，破口叠加混凝土碎边和分叉裂纹。按墙面网格检查四向连通，失去与墙底或相邻楼板连接的孤立区域会脱落。局部再按构件包围盒检查墙条、窗框和装饰条的连通性。包围盒可能把接近的构件视为相连。

后续需另行完成更精细的连续断面、工具动画、更多房间和校园环境，以及现有网页玩法向 UE 的迁移。