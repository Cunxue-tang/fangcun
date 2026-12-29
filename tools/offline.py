"""Build a self-contained, unconnected demo from the public fixture only."""
import argparse
import base64
import html
import hashlib
import json
from pathlib import Path, PurePosixPath
import posixpath
import re
from serve import MODULES, ROOT, asset

STATIC = 'await (await fetch(new URL(\'./loft.json\',import.meta.url))).json()'
IMPORT = re.compile(r"""(\b(?:from|import)\s*['"])(\.\.?/[^'"]+\.js)(['"])""")


# Keep the shareable build bound to the public example. A custom floor plan
# can disclose information even when all entity IDs still look like demo IDs.
FIXTURE='845de27239b570bc910990d245ec23c7277cd612352c98be9626a7b66c690132'
def check_fixture(raw):
    config=json.loads(raw)
    normalized=json.dumps(config,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode('utf-8')
    if hashlib.sha256(normalized).hexdigest()!=FIXTURE:
        raise ValueError('公开演示的默认户型已改变，请使用原始示例打包，私人配置另行保管。')
    return config


def make():
    mapping = {}
    config = check_fixture(asset('demo/loft.json'))
    for device in config['devices']:
        for key in ('entity', 'lamp', 'speed'):
            if key in device and not re.fullmatch(r'[a-z_]+\.demo_[a-z0-9_]+', device[key]):
                raise ValueError('Only simulated devices are supported')
    for file in MODULES:
        def resolve(match):
            rel = posixpath.normpath(str(PurePosixPath(file).parent / match.group(2)))
            if rel not in MODULES:
                raise ValueError(rel)
            return match.group(1) + 'studio/' + rel + match.group(3)
        text = asset(file).decode()
        if file == 'demo/main.js':
            if text.count(STATIC) != 1:
                raise ValueError('Unknown demo entry point')
            text = text.replace(STATIC, json.dumps(config, ensure_ascii=False))
        module = IMPORT.sub(resolve, text)
        key = 'studio/' + file
        mapping[key] = 'data:text/javascript;base64,' + base64.b64encode(module.encode()).decode()
    template = asset('index.html').decode()
    stub = '<script type="module" src="./demo/main.js"></script>'
    if template.count(stub) != 1:
        raise ValueError('Unknown HTML entry point')
    notice = (ROOT / 'card/vendor/THREE-LICENSE.txt').read_text(encoding="utf-8")
    page = template.replace(stub, '<!--\n' + html.escape(notice, quote=False) + '\n-->\n' +
        '<script type="importmap">' + json.dumps({'imports':mapping},separators=(',',':')) + '</script>\n'
        '<script type="module">import "studio/demo/main.js";</script>')
    page = page.replace('<meta charset="utf-8">', '''<meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">''')
    return page.replace('正在加载本地模拟。若直接双击源码中的 index.html，请改用项目提供的独立演示文件，或运行 <code>python3 tools/serve.py</code> 后打开终端打印的地址。', '正在加载离线演示。如长时间未显示，请用支持 WebGL 2 和 import maps 的新版浏览器打开。')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    target=parser.parse_args().output
    if target.suffix.lower() != '.html':
        parser.error('Choose an .html file')
    content=make()
    with target.open('x',encoding='utf-8') as file:
        file.write(content)
    print("离线演示已生成")
