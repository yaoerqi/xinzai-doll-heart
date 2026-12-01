"""Build a provider-independent public website; never bundle repository/user data."""
from pathlib import Path
from PIL import Image
import argparse, hashlib, json, re, shutil, zipfile

ROOT = Path(__file__).resolve().parents[1]
web_version=json.loads((ROOT/'package.json').read_text(encoding='utf-8'))['version']
if not re.fullmatch(r'[0-9A-Za-z.-]+',web_version):
    raise SystemExit('网页版本号格式不正确。')
parser = argparse.ArgumentParser()
parser.add_argument('--output', default='output/web-cn')
args = parser.parse_args()
destination = (ROOT / args.output).resolve()
if not destination.is_relative_to(ROOT / 'output'):
    raise SystemExit('发布结果必须位于本项目 output 目录内。')
public = destination / 'public'
public.mkdir(parents=True, exist_ok=True)
files = ['index.html','app.js','mobile.js','native.js','memory-core.js',
         'experience.js','styles.css','mobile.css','experience.css',
         'sync-core.js','library.js','album.js','cloud.js','library.css',
         'i18n-en.js','i18n.js','language.js','language.css']
designs = ROOT / 'designs'
mapping = {
    'assets/doll-hero.png': 'assets/doll-hero.webp',
    'assets/doll-cafe.png': 'assets/doll-cafe.webp',
    'heart-3d.png': 'heart-3d.webp',
    'cloud-3d.png': 'cloud-3d.webp',
}
media = []
def optimize(original, target, max_edge=1600, quality=86):
    assert original.is_file() and not original.is_symlink()
    target.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(original) as im:
        im = im.convert('RGB')
        im.thumbnail((max_edge,max_edge), Image.Resampling.LANCZOS)
        im.save(target, format='WEBP', quality=quality, method=6)
    media.append({'file':str(target.relative_to(public)).replace('\\','/'),
                  'before':original.stat().st_size,'after':target.stat().st_size})

for filename in files:
    source = ROOT / filename
    assert not source.is_symlink()
    data = source.read_text(encoding='utf-8')
    for old,new in mapping.items(): data=data.replace(old,new)
    if filename == 'index.html' and designs.is_dir():
        data=data.replace('<footer class="page-footer"><span>每一个小小的瞬间，都值得被珍藏。</span>',
            '<footer class="page-footer"><a href="designs/" style="color:inherit">糖心外壳设计</a>')
    if filename == 'index.html':
        data=re.sub(r'((?:src|href)="[^"?]+\.(?:js|css))(")',lambda m:m[1]+'?v='+web_version+m[2],data)
    (public/filename).write_text(data, encoding='utf-8')
for stem in ['doll-hero','doll-cafe']:
    optimize(ROOT/'assets'/f'{stem}.png',public/'assets'/f'{stem}.webp')

if designs.is_dir():
    (public/'designs').mkdir(exist_ok=True)
    for name in ['heart-2d.png','cloud-2d.png','heart-2d.svg','cloud-2d.svg','index.html']:
        source=designs/name
        if name.endswith('.html'):
            content=source.read_text(encoding='utf-8')
            for old,new in mapping.items(): content=content.replace(old,new)
            (public/'designs'/name).write_text(content,encoding='utf-8')
        else: shutil.copyfile(source, public/'designs'/name)
    for stem in ['heart-3d','cloud-3d']:
        source=designs/f'{stem}.webp'
        shutil.copyfile(source, public/'designs'/source.name)

for name in ['Caddyfile','compose.yaml','.env.example','start.sh']:
    source=ROOT/'deploy/web'/name
    (destination/name).write_bytes(source.read_bytes().replace(b'\r\n',b'\n'))
(destination/'部署说明.txt').write_text(
    '心仔网页独立发布包\n\n'
    'public/ 是完整静态网站，可以上传到已有静态托管，无需构建命令。\n'
    '自有服务器方案：服务器先安装 Docker Engine 与 Compose 插件。\n'
    '1. 将本压缩包全部解压到服务器的新目录。\n'
    '2. 将 .env.example 复制为 .env，填写自己的域名。\n'
    '3. 将域名 A 记录指向服务器公网 IPv4，并放行80/TCP、443/TCP（UDP可选）。\n'
    '4. 在该目录运行 sh start.sh。证书由 Caddy 自动申请及续期。\n'
    '5. 用国内手机关闭VPN，分别通过移动网络与Wi-Fi检查首页、照片、编辑器和设计页。\n'
    '6. 验证后再生成新二维码；原chatgpt.site二维码不会自动改变。\n\n'
    '域名若使用中国大陆节点，先按所选平台完成备案；香港节点按平台规则配置。\n'
    '新旧域名的浏览器存储不互通；已有个人回忆先从旧网站导出备份，再到新网站导入。\n'
    '这是网页体验版，安卓BLE和定位能力仍由安卓App提供。云同步服务尚需另行部署。\n',encoding='utf-8')
report={'status':'ready_for_deployment_not_published','version':web_version,'media':media,
        'before_media_bytes':sum(x['before'] for x in media),
        'after_media_bytes':sum(x['after'] for x in media),
        'files':[str(p.relative_to(public)).replace('\\','/') for p in public.rglob('*') if p.is_file()],
        'note':'资源本地化及压缩不等于已解决国内域名访问；需实际托管并做国内无VPN测试。'}
(destination/'build-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
archive=destination.parent/'心仔网页独立发布包.zip'
with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED) as z:
    for p in sorted(destination.rglob('*')):
        if p.is_file():z.write(p,arcname=p.relative_to(destination).as_posix())
static_archive=destination.parent/'心仔静态托管上传包.zip'
with zipfile.ZipFile(static_archive,'w',zipfile.ZIP_DEFLATED) as z:
    for p in sorted(public.rglob('*')):
        if p.is_file():z.write(p,arcname=p.relative_to(public).as_posix())
print(json.dumps({'archive':str(archive),'static_upload_zip':str(static_archive),'bytes':archive.stat().st_size,
                  'before_media':report['before_media_bytes'],
                  'after_media':report['after_media_bytes'],
                  'status':report['status']},ensure_ascii=False))
