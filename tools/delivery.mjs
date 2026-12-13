// Keep Blender's exports readable to other programs. On loopback only serve a
// precompressed copy when the browser asks for it. Vite handles identity,
// range requests, other resources and files created after startup as usual.
import {constants,brotliCompress} from 'node:zlib'
import {createHash} from 'node:crypto'
import {promisify} from 'node:util'
import {readFile,lstat,readdir} from 'node:fs/promises'
import {resolve} from 'node:path'

const compress=promisify(brotliCompress)
const accepts=header=>header?.split(',').some(item=>/^br(?:\s*;\s*q\s*=\s*(?:1(?:\.0{0,3})?|0?\.(?!0{1,3}$)\d{1,3}))?$/i.test(item.trim()))
export function delivery(){
 async function attach(server,preview){
  const root=preview?resolve(server.config.root,server.config.build.outDir):server.config.publicDir
  if(!root)return
  const sources=new Map()
  const encode=async source=>{
   const data=await readFile(source)
   const body=await compress(data,{params:{[constants.BROTLI_PARAM_QUALITY]:preview?9:5}})
   const tag='"'+createHash('sha256').update(body).digest('base64url')+'"'
   return {tag,body}
  }
  const prepare=async (url,path)=>{
   const info=await lstat(path)
   if(!info.isFile())return
   const entry={path,stamp:info.mtimeMs,size:info.size,payload:encode(path)}
   sources.set(url,entry)
   try{await entry.payload}catch{sources.delete(url)}
   return entry
  }
  for(const dir of ['houses','landscape']){
   const folder=resolve(root,dir)
   const names=await readdir(folder).catch(()=>[])
   await Promise.all(names.filter(file=>/^[a-z]+(?:-inside)?\.glb$/.test(file)).map(file=>
    prepare('/'+dir+'/'+file,resolve(folder,file)).catch(()=>{})))
  }
  server.middlewares.use(async (req,res,next)=>{
   const url=req.url.split('?')[0]
   let entry=sources.get(url)
   if(!entry||!['HEAD','GET'].includes(req.method))return next()
   res.setHeader('Vary','Accept-Encoding')
   if(req.headers.range||!accepts(req.headers['accept-encoding']))return next()
   try{
    const info=await lstat(entry.path)
    if(!info.isFile())return next()
    if(info.mtimeMs!==entry.stamp||info.size!==entry.size)entry=await prepare(url,entry.path)
    if(!entry)return next()
    const {tag,body}=await entry.payload
    res.setHeader('Content-Type','model/gltf-binary')
    res.setHeader('Cache-Control','no-cache')
    res.setHeader('Content-Encoding','br')
    res.setHeader('ETag',tag)
    if(req.headers['if-none-match']===tag){
     res.statusCode=304
     return res.end()
    }
    res.setHeader('Content-Length',body.length)
    res.end(req.method==='HEAD'?undefined:body)
   }catch{return next()}
  })
 }
 return {name:'willow-model-delivery',configureServer:s=>attach(s,false),configurePreviewServer:s=>attach(s,true)}
}
