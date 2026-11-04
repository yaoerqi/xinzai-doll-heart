const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.md':'text/plain; charset=utf-8'};
http.createServer((req,res)=>{
  let target;
  try { target = path.resolve(root, '.' + decodeURIComponent(new URL(req.url,'http://localhost').pathname.replaceAll('\\','/'))); } catch {res.writeHead(400);res.end();return;}
  if(target!==root && !target.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  if(target===root)target=path.join(root,'index.html');
  const relative=path.relative(root,target).replaceAll('\\','/');
  const publicFiles=new Set(['index.html','app.js','mobile.js','native.js','memory-core.js','experience.js','styles.css','mobile.css','experience.css','sync-core.js','library.js','album.js','cloud.js','library.css','i18n-en.js','i18n.js','language.js','language.css']);
  if(!publicFiles.has(relative)&&!/^assets\/[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp|svg)$/.test(relative)){res.writeHead(404);res.end('Not found');return;}
  fs.readFile(target,(err,data)=>{if(err){res.writeHead(404);res.end('Not found');return}res.writeHead(200,{'Content-Type':types[path.extname(target)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(data)});
}).listen(4173,'127.0.0.1',()=>console.log('心仔原型：http://127.0.0.1:4173'));
