const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const files = new Set(['index.html','legacy.css','obsidian.css','model.js','legacy.js','film.js','obsidian.js','research.js','education.js'])
const contentTypes = {'.html':'text/html','.css':'text/css','.js':'text/javascript'}
function createServer() {
  return http.createServer((req,res) => {
    const pathname = new URL(req.url,'http://localhost').pathname
    const file = pathname==='/'||pathname==='/nanocore-obsidian/'?'index.html':pathname.replace(/^\/(nanocore-obsidian\/)?/,'')
    if(file==='favicon.ico'){res.writeHead(204);res.end();return}
    if(!files.has(file)){res.writeHead(404);res.end('Not found');return}
    res.writeHead(200,{'Content-Type':contentTypes[path.extname(file)]+'; charset=utf-8'})
    fs.createReadStream(path.join(__dirname,file)).pipe(res)
  })
}
if(require.main===module){
  const port=Number(process.env.NANOCORE_PORT||4173)
  createServer().listen(port,'127.0.0.1',()=>console.log('NANOCORE at http://127.0.0.1:'+port))
}
module.exports={createServer}
