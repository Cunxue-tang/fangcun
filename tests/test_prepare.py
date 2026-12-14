import base64
import json
from pathlib import Path
import re
import sys
import tempfile
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from prepare import fixture, prepare, validate
from serve import MODULES, ROOT, asset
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


if __name__ == '__main__':
    unittest.main()
