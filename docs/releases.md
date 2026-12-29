# 方寸版本记录

## v1.1.1

- 修复在 Home Assistant 里点「退出」后仍停留在全屏的问题。设备面板开着也能退出，再次放大时可以接着操作。
- 浏览器不允许原生全屏时，卡片会尝试铺满页面。系统状态栏可能仍然可见。如果外层应用已在全屏，收起卡片时保留外层全屏。
- 分享链接、[原提示词](original-prompt.md) 和配置格式保持不变。已部署的用户可按[升级说明](setup.md)换用新目录，原来的仪表盘和私有配置都可保留。需要回退时可取回 [v1.1.0](https://github.com/Cunxue-tang/fangcun/releases/tag/v1.1.0)。

## v1.1.0

旧提示词依然使用 [仓库首页](https://github.com/Cunxue-tang/fangcun)、[README.md](../README.md) 和 [AI_START_HERE.md](../AI_START_HERE.md)。[完整原文](../PROMPT.txt) 和 [简短版](../方寸-发给AI.txt) 随启动包提供。

| 想做什么 | 在新版怎么试 |
| --- | --- |
| 查看灯但保持开关不变 | 按住灯约半秒，或在「设备」里点名字。普通视图直接轻点灯可切换照明。 |
| 找到正在用的设备 | 点「设备」，搜「还在转的风扇」「亮着的灯」或「正在制冷的空调」。点星标加入常用。 |
| 看哪间屋最热 | 打开温度排行。只列有合格读数的房间，支持混合摄氏度和华氏度。 |
| 调风扇灯 | 照明与电机同时展开。连续调节按项目保留最后目标，转速跟随设备回报。 |
| 看窗帘开了多少 | 面板给出开度和方向示意。运动时支持暂停。冲突或离线会说明状态，旧值不算当前值。 |
| 在小屏上使用 | 横屏控制区和模型并排。手机竖屏改为下方面板，特别短的窗口优先保证操作区域。 |
| 先核对自己的配置 | 使用 `python3 -B tools/prepare.py --config 路径 --check`，不会写入 HA。 |

示例使用独立制作的虚构双区工作室，不含真实家庭数据。能否接入实际设备，取决于用户的 HA 实体及其能力。工程不会自动转换任意户型、登录账号或部署到家中。

## 下载和回退

- [下载当前离线演示](https://github.com/Cunxue-tang/fangcun/releases/latest/download/fangcun-demo.html) · [当前启动包](https://github.com/Cunxue-tang/fangcun/releases/latest/download/fangcun-starter.zip) · [校验值](https://github.com/Cunxue-tang/fangcun/releases/latest/download/SHA256SUMS.txt)
- 已安装用户请先备份，按[更新与回退](setup.md)用新目录核对，保留旧资源、原来的仪表盘和私有映射。更新仓库不会替换已经安装在家庭系统里的文件。
- 如需复现较早版本，参见 [v1.0.0](https://github.com/Cunxue-tang/fangcun/releases/tag/v1.0.0)。
