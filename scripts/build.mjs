import {build} from 'vite';
import {readFile,writeFile} from 'node:fs/promises';
await build();
const suppliedUrl=process.env.SITE_URL || process.env.URL;
let metadata='';
if(suppliedUrl){
  const parsed=new URL(suppliedUrl);
  if(!['http:','https:'].includes(parsed.protocol)) throw new Error('SITE_URL must be an HTTP(S) website URL');
  const origin=parsed.origin;
  const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
  metadata=`<link rel="canonical" href="${escape(origin)}/" />\n<meta property="og:url" content="${escape(origin)}/" />\n<meta property="og:image" content="${escape(origin)}/images/pg-5.jpg" />`;
}
const file=new URL('../dist/index.html',import.meta.url);
let html=(await readFile(file,'utf8')).replace('<!-- SITE_META -->','');
if(metadata)html=html.replace('</head>',`${metadata}\n</head>`);
await writeFile(file,html);
