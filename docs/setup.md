# 从模拟到第一盏灯

## 先试用

只看效果时，下载发布页的 `fangcun-demo.html`，保存后用支持 WebGL 2 和 import maps 的新版桌面浏览器打开。没有 HA 也能试。浏览器限制本地文件时，使用下方的源码预览。

在解压后的源码顶层运行 `python3 tools/serve.py --open`。脚本只在本机回环地址启动，只提供演示需要的文件。预览完成后在终端按 Ctrl+C。请不要在存有私人配置的目录下启动通用文件服务器。

使用 `python3 -B tools/prepare.py --config demo/loft.json --check` 可先检查示例。换成自己的 JSON 路径后，命令只输出统计和注意事项，不连接 HA。

## 已有 Home Assistant

先确认 HA 能控制一盏安全的照明灯，且从原厂 App 开关时 HA 会更新。只绑定已核实用途的实体。不要把插座、电机、加热设备、门锁等作为照明开关使用。

### 1. 在电脑生成私有配置

先备份当前仪表盘和已有资源，保留恢复方式。在项目目录运行命令，将 `light.example_lamp` 换成实际的照明实体 ID。目标目录必须是仓库外的新目录。

```sh
python3 tools/prepare.py --light light.example_lamp --out ~/fangcun-private/first
```

Windows 可使用 `py -3`，路径换成自己有权限的目录。确认是照明的开关也可以用 `switch` 域的实体。

- `www/fangcun/` 中只有通用卡片、依赖和第三方许可。保持内部目录结构。
- `card.private.json` 是私有卡片配置。默认 `control: false`。不要放进 `www`，也不要提交到公开仓库。

### 2. 添加卡片资源

1. 将生成的 `www/fangcun/` 目录复制到 HA 配置目录下的 `www/` 中。最终入口应为 `www/fangcun/fangcun-card.js`。如果原来还没有 `www`，按 [HA 官方说明](https://www.home-assistant.io/integrations/http/) 建立并安排一次重启。**能访问 HA 的人可以直接读取这个静态目录。** 不要放令牌、户型、设备映射、私密模型和备份。
2. 在「设置 → 仪表盘」的「资源」里添加 `/local/fangcun/fangcun-card.js?v=1.1.1`，类型选 **JavaScript 模块**。如资源由 YAML 管理，按 [官方资源注册说明](https://contributors.home-assistant.io/frontend/custom-ui/resources/) 处理，避免重复注册。
3. 刷新前端，在一个新的测试视图添加手动卡片。将 `card.private.json` 的对象内容粘贴到代码编辑器。支持 YAML 的编辑器也可以手动填写下方等价内容。如果有编辑器格式限制，在本机把 JSON 转成 YAML，不要使用在线转换网站。

```yaml
type: custom:fangcun-card
title: 第一盏灯
control: false
view: plan
theme: auto
rooms:
  - id: first
    name: 测试区
    rect: [0, 0, 4, 4]
devices:
  - name: 测试照明
    room: first
    at: [0.5, 0.5]
    entity: light.example_lamp
```

### 3. 比对，再控制

在原厂 App 或墙上操作这盏灯，对比实物、HA、模型三处的状态。核对无误并获现场操作同意后，仅在私有仪表盘把 `control` 改成 `true`。现在点灯模型或标记，会切换照明，并打开细节面板。长按灯、从「设备」列表选择或查找时选中地图标记，都只查看详情。组合风扇灯点模型只切换照明，风扇单独控制。

多房间配置见 [模型与设备](model.md)。用 `python3 tools/prepare.py --config ~/fangcun-private/my-card.json --out ~/fangcun-private/next` 可以重新验证和生成。脚本每次都默认输出只读配置，明确需要可操作配置时才加 `--enable-control`。它不会登录 HA、改写 HA 或操作实物。

## 更新、撤回

- 记录现用资源地址、配置和可回退的旧版本。升级时用新的静态目录名，如 `www/fangcun-v111/`，保留旧目录。这让相对导入的子模块也能换到新路径。
- 把原有资源改为新路径，例如 `/local/fangcun-v111/fangcun-card.js?v=1.1.1`，完整刷新浏览器。确认没有重复的同名卡片资源。
- 出问题时，恢复旧资源地址和仪表盘的私有配置，完整刷新并核对实物状态。首次试用可移除测试卡片，确认没有其他页面引用后再移除新增资源。
- 卡片通过 HA 前端已登录的 `hass` 对象操作。只读开关用于避免误触，访问权限仍由 HA 账户管理。参考 [HA 自定义卡片](https://contributors.home-assistant.io/frontend/custom-ui/card/)。
