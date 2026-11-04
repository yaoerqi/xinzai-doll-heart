"""Generate the replacement QR only after the actual independent website is online."""
from pathlib import Path
from urllib.parse import urlsplit
import argparse, json, sys, urllib.request
from PIL import Image,ImageDraw,ImageFont

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'.tooling/qr-deps'))
import qrcode,zxingcpp
from qrcode.image.svg import SvgPathImage

parser=argparse.ArgumentParser()
parser.add_argument('url',help='已上线且准备给朋友分享的 HTTPS 网址')
args=parser.parse_args()
url=args.url.rstrip('/')
parsed=urlsplit(url)
host=parsed.hostname or ''
if parsed.scheme!='https' or not host or parsed.username or parsed.password or parsed.query or parsed.fragment:
    raise SystemExit('请输入没有账号、查询令牌或片段的正式 HTTPS 网址。')
if host.endswith(('.example','.invalid','.test','.chatgpt.site','.edgeone.dev','.edgeone.site')) or host in ['localhost','127.0.0.1','example.com']:
    raise SystemExit('不能把占位、本机、旧托管或国内访问受限的默认预览域名做成长期分享二维码。请先完成自定义域名配置。')
req=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0 (XinZai website verification)'})
with urllib.request.urlopen(req,timeout=20) as response:
    html=response.read(2*1024*1024).decode('utf-8','replace')
    final=urlsplit(response.url)
    if response.status!=200 or final.scheme!='https' or final.hostname!=host:
        raise SystemExit('网址未直接返回本域 HTTPS 页面，请先检查部署、证书和跳转。')
if '心仔' not in html or 'app.js' not in html:
    raise SystemExit('网址没有返回预期的心仔页面，请先核对发布结果。')

dest=ROOT/'output/国内访问二维码'/host
dest.mkdir(parents=True,exist_ok=True)
qr=qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_Q,box_size=16,border=4)
qr.add_data(url);qr.make(fit=True)
qr.make_image(fill_color='#17231b',back_color='white').save(dest/'心仔网页二维码.png')
qr.make_image(image_factory=SvgPathImage).save(dest/'心仔网页二维码.svg')
pitch=max(4,min(12,760//len(qr.get_matrix())))
poster_qr=qrcode.QRCode(version=qr.version,error_correction=qrcode.constants.ERROR_CORRECT_Q,box_size=pitch,border=4)
poster_qr.add_data(url);poster_qr.make(fit=False)
code=poster_qr.make_image(fill_color='#17231b',back_color='white').convert('RGB')
poster=Image.new('RGB',(1080,1440),'#f8f6f0');draw=ImageDraw.Draw(poster)
def center(content,y,size,bold=False,color='#52684f'):
    font=ImageFont.truetype('C:/Windows/Fonts/'+('msyhbd.ttc' if bold else 'msyh.ttc'),size)
    width=draw.textbbox((0,0),content,font=font)[2]
    draw.text(((1080-width)/2,y),content,font=font,fill=color)
draw.rounded_rectangle((45,45,1035,1395),radius=46,fill='#fffdf8',outline='#dedbcf',width=2)
center('X I N Z A I',105,29)
center('心仔',170,74,True)
center('给娃娃一颗心，留下我们的回忆。',285,31,color='#777565')
left=(1080-code.width)//2;top=407
draw.rounded_rectangle((left-20,top-20,left+code.width+20,top+code.height+20),radius=25,fill='white',outline='#c2ccb5',width=3)
poster.paste(code,(left,top))
center('扫码进入我们的小世界',1200,41,True)
center('网页体验版 · 无需安装',1275,27,color='#777565')
center(host,1332,20,color='#878273')
poster.save(dest/'心仔扫码海报.png')
for p in ['心仔网页二维码.png','心仔扫码海报.png']:
    decoded=zxingcpp.read_barcode(Image.open(dest/p))
    assert decoded and decoded.text==url,p
report={'url':url,'https_page_verified':True,'qr_decode_verified':True,
        'china_mobile_no_vpn_test':'需记录真实手机运营商/Wi-Fi的实测结果；此程序不作跨运营商可用性承诺。'}
(dest/'验证记录.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'output':str(dest),**report},ensure_ascii=False))
