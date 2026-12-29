import base64
import hashlib
import subprocess
import json
from pathlib import Path
import re
import sys
import tempfile
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from prepare import fixture, prepare, validate, review
from serve import MODULES, ROOT, ALLOWED, DemoServer, asset
from offline import make


class Packaging(unittest.TestCase):
    def test_isolated_static_code(self):
        with tempfile.TemporaryDirectory() as tmp:
            out=Path(tmp)/'new'
            cfg=fixture('switch.demo_only_here')
            cfg['control']=True
            private=prepare(cfg,out)
            self.assertFalse(private['control'])
            for f in (out/'www').rglob('*'):
                if f.is_file():
                    self.assertNotIn(b'switch.demo_only_here',f.read_bytes())
                    self.assertNotEqual(f.suffix,'.json')
            self.assertTrue((out/'www/fangcun/fangcun-card.js').exists())
            self.assertTrue((out/'www/fangcun/vendor/THREE-LICENSE.txt').exists())
            self.assertEqual(private,json.loads((out/'card.private.json').read_text(encoding='utf-8')))
            with self.assertRaises(ValueError):
                prepare(cfg,out,True)
            self.assertFalse(json.loads((out/'card.private.json').read_text(encoding='utf-8'))['control'])
            self.assertTrue(prepare(cfg,Path(tmp)/'next',True)['control'])

    def test_no_private_output_in_repo(self):
        with self.assertRaises(ValueError):
            prepare(fixture('light.demo_one'),ROOT/'private')
        with tempfile.TemporaryDirectory() as tmp:
            (Path(tmp)/'.git').mkdir()
            with self.assertRaises(ValueError):
                prepare(fixture('light.demo_one'),Path(tmp)/'subdir'/'test')

    def test_validation(self):
        validate(json.loads(asset('demo/loft.json')))
        for x in ['alarm_control_panel.demo','script.something','light.a b','dummy','camera.demo']:
            with self.assertRaises(ValueError):
                fixture(x)
        for key in ['url','service','unknown_parameter']:
            with self.assertRaises(ValueError):
                validate({**fixture('light.bulb'),key:'extra'})
        with self.assertRaises(ValueError):
            c=fixture('light.demo_test')
            c['devices'][0]['at'][0]=float('nan')
            validate(c)

    def test_module_graph_fits_startup_queue(self):
        self.assertEqual(ALLOWED, set(MODULES) | {"index.html","demo/loft.json"})
        self.assertGreaterEqual(DemoServer.request_queue_size, len(ALLOWED))
        for path in ALLOWED:
            self.assertTrue(asset(path))

    def test_http_allowlist(self):
        self.assertIn(b'fangcun-card',asset('index.html'))
        for p in ('.git/config','card.private.json','/etc/passwd','../demo/loft.json','tools/serve.py'):
            self.assertRaises(FileNotFoundError,asset,p)

    def test_offline_imports(self):
        page=make()
        self.assertIn("connect-src 'none'",page)
        raw=re.search(r'<script type="importmap">(.*?)</script>',page).group(1)
        mapping=json.loads(raw)['imports']
        self.assertEqual(set(mapping),{'studio/'+f for f in MODULES})
        for key,value in mapping.items():
            src=base64.b64decode(value.split(',',1)[1]).decode('utf-8')
            self.assertNotRegex(src,r"""(?:\bfrom|\bimport)\s*['"]\.\.?/[^'"]+\.js""")
            if key=='studio/demo/main.js':
                self.assertNotIn('fetch(',src)
                self.assertIn('demo_pendant',src)
        self.assertIn('The MIT License',page)


class ReleaseContract(unittest.TestCase):
    def test_shared_text_and_entrypoints(self):
        prompt=(ROOT/'PROMPT.txt').read_text(encoding='utf-8')
        short=(ROOT/'方寸-发给AI.txt').read_text(encoding='utf-8')
        self.assertIn('\n'+prompt+'```', (ROOT/'docs/original-prompt.md').read_text(encoding='utf-8'))
        for text,digest in ((prompt,'fc61cbdb0b3c35c2760dd748d48b43c2384c98e87faaaba9525db73266b2a195'),
                            (short,'2a73b4e63cb0fd89f4aebe370e1876dbad8d0899670b5498fb6b67615d2df125')):
            self.assertEqual(hashlib.sha256(text.encode('utf-8')).hexdigest(),digest)
            self.assertIn('https://github.com/Cunxue-tang/fangcun',text)
            for name in ['README.md','AI_START_HERE.md']:
                self.assertIn(name,text)
                self.assertTrue((ROOT/name).is_file())
        doc=(ROOT/'README.md').read_text(encoding='utf-8')
        for file in ['fangcun-demo.html','fangcun-starter.zip']:
            self.assertIn('releases/latest/download/'+file,doc)

    def test_offline_build_rejects_a_modified_floor_plan(self):
        from offline import check_fixture
        cfg=json.loads(asset('demo/loft.json'))
        self.assertEqual(check_fixture(json.dumps(cfg)),cfg)
        cfg['rooms'][0]['rect'][1]=0.4
        with self.assertRaises(ValueError):
            check_fixture(json.dumps(cfg))

    def test_readonly_review_and_legacy_flags(self):
        example=ROOT/'demo/loft.json'
        config=json.loads(example.read_bytes())
        record=review(config)
        self.assertEqual([record[k] for k in ('rooms','devices','channels')],[2,5,6])
        with tempfile.TemporaryDirectory() as tmp:
            def execute(*args):
                return subprocess.run([sys.executable,'-B',str(ROOT/'tools/prepare.py'),*args],
                                      cwd=tmp,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
            self.assertEqual(execute('--check','--config',str(example)).returncode,0)
            self.assertNotEqual(execute('--check','--light','light.example','--enable-control').returncode,0)
            self.assertFalse(list(Path(tmp).iterdir()))
            loc=Path(tmp)/'new'
            self.assertEqual(execute('--light','light.test_only','--out',str(loc)).returncode,0)
            self.assertIs(json.loads((loc/'card.private.json').read_bytes())['control'],False)
            for m in MODULES:
                if m.startswith('card/'):
                    self.assertTrue((loc/'www/fangcun'/m[5:]).is_file())

    def test_new_fields_are_optional_and_checked(self):
        old=fixture('light.test_only')
        self.assertEqual(review(old)['channels'],1)
        for bad in [None,True,1,[''],[11],['abc']*13]:
            cfg=fixture('switch.test_only')
            cfg['devices'][0]['aliases']=bad
            with self.assertRaises(ValueError):
                validate(cfg)
        for bad in ['true',1,[],{}]:
            with self.assertRaises(ValueError):
                validate({**old,'control':bad})
        cfg=json.loads(asset('demo/loft.json'))
        d=next(d for d in cfg['devices'] if d['entity'].startswith('cover.'))
        d.update(side='left',sheer=True)
        validate(cfg)
        d.update(side='unsupported')
        with self.assertRaises(ValueError):
            validate(cfg)


if __name__ == '__main__':
    unittest.main()
