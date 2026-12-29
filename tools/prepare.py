"""Stage static code and private Lovelace card config separately. No HA writes."""
from argparse import ArgumentParser
import json
from pathlib import Path
import re
from serve import MODULES, ROOT, asset

CARD_FILES = tuple(f for f in MODULES if f.startswith('card/'))
FIELDS = {'type','title','control','theme','view','rooms','devices'}
ROOM = {'id','name','rect','decor','temperature','humidity','presence','aliases'}
DEVICE = {'name','room','entity','lamp','speed','at','sheer','side','aliases'}


def check(condition, reason):
    if not condition:
        raise ValueError(reason)


def number(n):
    return type(n) in (float, int) and -500 <= n <= 500


def label(s):
    return isinstance(s, str) and 0 < len(s.strip()) <= 64


def aliases(item):
    options=item.get('aliases',[])
    check(isinstance(options,list) and len(options)<=12 and all(label(n) for n in options),
          'aliases 请使用不超过 12 个短名称')


def matches(pattern, value):
    return isinstance(value, str) and bool(re.fullmatch(pattern, value))


def fixture(entity):
    check(matches(r'(light|switch)\.[a-z0-9_]+', entity), '只允许一盏灯或一个照明开关')
    return {'type':'custom:fangcun-card','title':'第一盏灯','theme':'auto','view':'plan',
            'rooms':[{'id':'first','name':'测试区','rect':[0,0,4,4]}],
            'devices':[{'name':'测试照明','entity':entity,'room':'first','at':[0.5,0.5]}]}


def validate(config):
    check(isinstance(config, dict) and set(config) <= FIELDS, '发现不支持的顶层字段')
    check(config.get('type') == 'custom:fangcun-card', '请使用正确卡片类型')
    check(label(config.get('title','我的家')), '请核对标题')
    check(type(config.get('control',False)) is bool,'control 需要布尔值')
    check(config.get('theme','auto') in ['day','night','auto'], '无效主题')
    check(config.get('view','plan') in ['plan','orbit'], '无效视图')
    check(isinstance(config.get('rooms'),list) and config['rooms'], '需要区域列表')
    check(isinstance(config.get('devices'),list), '需要设备列表')
    rooms, bound, rects = set(), set(), []
    for r in config['rooms']:
        check(isinstance(r,dict) and set(r) <= ROOM and label(r.get('name')), '请核对区域字段')
        check(matches(r'[a-z][a-z0-9_]{0,40}',r.get('id')) and r['id'] not in rooms, '区域 ID 无效或重复')
        aliases(r)
        rooms.add(r['id'])
        rect=r.get('rect')
        check(isinstance(rect,list) and len(rect)==4 and all(map(number,rect))
              and all(1<=n<=60 for n in rect[2:]),'rect 形如 [0,0,4,4]，单位为米')
        x,z,w,d=rect
        for u,v,s,t in rects:
            check(x+w<=u+1e-6 or u+s<=x+1e-6 or z+d<=v+1e-6 or v+t<=z+1e-6, '区域地板重叠')
        rects.append(rect)
        check(r.get('decor','empty') in ['empty','lounge','atelier'],'无效陈设')
        for k in ['temperature','humidity','presence']:
            if k in r:
                check(matches(('binary_sensor' if k=='presence' else 'sensor')+r'\.[a-z0-9_]+',r[k]), '传感器类型不匹配')
    for dev in config['devices']:
        check(isinstance(dev,dict) and set(dev)<=DEVICE and label(dev.get('name')), '请核对设备字段')
        check(label(dev.get('room')) and dev['room'] in rooms,'设备引用的区域不存在')
        at=dev.get('at')
        check(isinstance(at,list) and len(at)==2 and all(number(n) and 0<=n<=1 for n in at),'at 需要两个 0 到 1 的数字')
        entity=dev.get('entity')
        check(matches(r'(light|switch|fan|cover|climate)\.[a-z0-9_]+',entity),'设备类型不支持或 ID 错误')
        if 'lamp' in dev:
            check(entity.startswith('fan.') and matches(r'(light|switch)\.[a-z0-9_]+',dev['lamp']), '灯需绑定到风扇')
        if 'speed' in dev:
            check(entity.startswith('fan.') and matches(r'number\.[a-z0-9_]+',dev['speed']), '速度实体仅作读数')
        aliases(dev)
        if 'side' in dev:
            check(entity.startswith('cover.') and dev['side'] in ['left','right','both'],'帘布收拢方向无效')
        if 'sheer' in dev:
            check(entity.startswith('cover.') and type(dev['sheer']) is bool,'纱帘选项只能用于窗帘')
        for key in ('entity','lamp'):
            if key in dev:
                check(dev[key] not in bound,'请勿重复绑定同一个实体')
                bound.add(dev[key])


def review(config):
    """Local, offline checks. Never guess a device type or a real entity ID."""
    validate(config)
    warnings=[]
    count=len(config['devices'])
    mapped=[d[k] for d in config['devices'] for k in ('entity','lamp') if k in d]
    if not count:
        warnings.append('尚未映射设备。')
    if any('.demo_' in k or '.example_' in k for k in mapped):
        warnings.append('发现示例命名。先核实实际照明实体，示例运行结果不能作为实测。')
    if any(k.startswith('switch.') for k in mapped):
        warnings.append('包含开关。请逐个确认只连接照明。')
    if any(k.startswith('cover.') for k in mapped):
        warnings.append('窗帘需核对运动方向和位置回传。不确定时保持只读。')
    pinned=set()
    for i,d in enumerate(config['devices'],1):
        pair=(d['room'],tuple(d['at']))
        if pair in pinned:
            warnings.append(f'第 {i} 个设备与前一设备在同一点，请确认是否应合并通道。')
        pinned.add(pair)
    return dict(rooms=len(config['rooms']),devices=count,channels=len(mapped),messages=warnings)


def prepare(config, out, control=False):
    validate(config)
    check(type(control) is bool,'请明确是否启用控制')
    root=out.expanduser().resolve()
    check(root!=ROOT and ROOT not in root.parents,'请将私有适配目录放在公开项目之外')
    check(not root.exists(),'输出目录已存在，为保留旧文件，请选新目录')
    check(not any((p/'.git').exists() for p in root.parents),'请选择 Git 仓库以外的私有目录')
    files = {f[5:]:asset(f) for f in CARD_FILES}
    notice=ROOT/'card/vendor/THREE-LICENSE.txt'
    check(not notice.is_symlink(),'依赖许可不能是链接')
    files['vendor/THREE-LICENSE.txt']=notice.read_bytes()
    root.mkdir(mode=0o700,parents=True,exist_ok=False)
    (root/'.gitignore').write_text('*\n',encoding='utf-8')
    for rel,data in files.items():
        dest=root/'www/fangcun'/rel
        dest.parent.mkdir(exist_ok=True,parents=True)
        dest.write_bytes(data)
    private={**config,'control':bool(control)}
    (root/'card.private.json').write_text(json.dumps(private,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    return private


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--light', help='单灯 light 实体或仅用于照明的 switch')
    source.add_argument('--config',type=Path, help='本机私有卡片 JSON')
    action=parser.add_mutually_exclusive_group(required=True)
    action.add_argument('--out',type=Path,help='仓库以外的新目录')
    action.add_argument('--check',action='store_true',help='仅做离线检查，不生成目录')
    parser.add_argument('--enable-control',action='store_true',help='明确将输出卡片切换为可操作模式')
    args=parser.parse_args()
    try:
        cfg=fixture(args.light) if args.light is not None else json.loads(args.config.read_text(encoding='utf-8'))
        if args.check:
            check(not args.enable_control,'检查模式不能同时启用控制')
            stat=review(cfg)
            print('配置格式通过，{} 个区域、{} 个设备、{} 个可映射通道。'.format(stat['rooms'],stat['devices'],stat['channels']))
            for warning in stat['messages']:
                print('· '+warning)
            print('未连接家庭后台，未操作设备，未创建部署文件。')
            raise SystemExit(0)
        result=prepare(cfg,args.out,args.enable_control)
    except (ValueError,OSError) as exc:
        parser.error(str(exc))
    print('已生成可控配置' if result['control'] else '已生成只读配置')
    print('只部署 www/fangcun 里的通用代码。card.private.json 只在私人仪表盘编辑器使用。')
