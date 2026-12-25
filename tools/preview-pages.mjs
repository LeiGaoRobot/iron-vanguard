import http from 'node:http';
import fs from 'node:fs';
const rec=process.argv.includes('--capture'),dir=rec?'dist/record/':'docs/';
const port=rec?8258:8259;
http.createServer(async(req,res)=>{
 const name=req.url.split('?')[0].slice(1)||'index.html';
 if(rec&&req.method==='POST'&&req.headers.origin==='http://127.0.0.1:8258'&&/^(chunk|still)\d{1,3}$/.test(name)){
   const chunks=[];let len=0;
   for await(const d of req){if((len+=d.length)>8000000)return res.writeHead(413).end();chunks.push(d)}
   fs.writeFileSync(dir+name+(name.startsWith('still')?'.jpg':''),Buffer.concat(chunks));console.log(name,len);return res.end('ok');
 }
 const path=name==='record.js'&&rec?'tools/record.js':dir+name;
 if(!/^[\w.-]+\.(html|js|bin|jpg|webm|txt)$/.test(name)||!fs.existsSync(path))return res.writeHead(404).end();
 res.setHeader('Content-Type',({html:'text/html;charset=utf-8',js:'text/javascript',bin:'application/octet-stream',jpg:'image/jpeg',webm:'video/webm'})[name.split('.').pop()]||'text/plain');
 fs.createReadStream(path).pipe(res);
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port));
