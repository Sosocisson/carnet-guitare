/* Lecture d'un PDF de partitions : reconstruit les lignes, les colonnes,
   place les accords sur les paroles et découpe le recueil en chansons. */
(function(root){
const SECT={verse:'Couplet',chorus:'Refrain','pre-chorus':'Pré-refrain',prechorus:'Pré-refrain',bridge:'Pont',intro:'Intro',outro:'Outro',solo:'Solo',interlude:'Interlude',instrumental:'Instrumental',couplet:'Couplet',refrain:'Refrain',refain:'Refrain','pré-refrain':'Pré-refrain','pre-refrain':'Pré-refrain','pré refrain':'Pré-refrain','pre refrain':'Pré-refrain',pont:'Pont',fin:'Fin',pause:'Pause',ending:'Fin',hook:'Refrain',final:'Final'};
const QOK=/^(m|M|M7|M6|7|m7|6|m6|sus2|sus4|dim|maj7|aug|add9|9|m9|5|7sus4|11|13|maj9|M7|7M)?$/;
function chordTok(w){w=w.replace(/[*()|]/g,'');if(!w)return null;const m=/^([A-G])([#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(w);if(!m||!QOK.test(m[3]))return null;let q=m[3].replace(/^M(?!aj)/,'m');return m[1]+m[2]+q+(m[4]?'/'+m[4]:'')}
const isRepeat=w=>/^\(?x\d\)?$/i.test(w);
// largeur relative des caractères (police sans empattement)
let CW=c=>/[il.,'’:;!|]/.test(c)?.28:/[ fjrtI()\-]/.test(c)?.36:/[mwMW]/.test(c)?.85:/[A-Z]/.test(c)?.66:.52;
function sectName(t){const s=t.trim();const m=/^([A-Za-zÀ-ÿ\- ]+?)\s*(\d*)\s*:\s*(.*)$/.exec(s)||/^\[\s*([A-Za-zÀ-ÿ\- ]+?)\s*(\d*)\s*\]\s*(.*)$/.exec(s);if(!m)return null;const k=m[1].toLowerCase().trim();if(!SECT[k])return null;return {name:SECT[k]+(m[2]?' '+m[2]:''),rest:m[3].trim()}}

function rowsOfPage(pg){
  const its=pg.items.filter(i=>i.s.trim()).map(i=>({...i}));
  its.sort((a,b)=>b.y-a.y||a.x-b.x);
  const lines=[];
  for(const it of its){let L=lines.find(l=>Math.abs(l.y-it.y)<=Math.max(2,it.size*.35));if(!L){L={y:it.y,items:[]};lines.push(L)}L.items.push(it)}
  lines.forEach(l=>{l.items.sort((a,b)=>a.x-b.x);l.size=Math.max(...l.items.map(i=>i.size))});
  lines.sort((a,b)=>b.y-a.y);
  const W=pg.W,mid=W*.49;
  const whole=l=>isTabLine(l)||/(accords\s*:|rythme\s*:|capo)/i.test(l.items.map(i=>i.s).join(' '))||/^\s*«/.test(l.items[0].s);
  const crosses=l=>l.items.some(i=>i.x<mid&&i.x+i.w>W*.51);
  const isSplit=l=>!whole(l)&&!crosses(l)&&l.items.some(i=>i.x>=mid);
  const flat=()=>lines.map(l=>({y:l.y,size:l.size,items:l.items}));
  if(lines.filter(isSplit).length<6)return flat();
  const fs=lines.find(isSplit);
  const top=lines.filter(l=>l.y>fs.y+.5),rest=lines.filter(l=>l.y<=fs.y+.5);
  const left=[],rightc=[];
  rest.forEach(l=>{if(whole(l)||crosses(l)){left.push({y:l.y,size:l.size,items:l.items});return}
    const a=l.items.filter(i=>i.x<mid),b=l.items.filter(i=>i.x>=mid);if(a.length)left.push({y:l.y,size:Math.max(...a.map(i=>i.size)),items:a});if(b.length)rightc.push({y:l.y,size:Math.max(...b.map(i=>i.size)),items:b})});
  return [...top.map(l=>({y:l.y,size:l.size,items:l.items})),...left,{y:-1,size:0,items:[],colbreak:true},...rightc];
}
function isTabLine(l){const t=l.items.map(i=>i.s).join('').replace(/\s+/g,'');return /^[eBGDAEbgda]\|?[-0-9|hpbrx/\\~()]{6,}/.test(t)&&(t.match(/-/g)||[]).length>4}

function rowText(r){let s='',last=null;for(const it of r.items){if(last!==null){const gap=it.x-last;if(gap>r.size*.2)s+=' '.repeat(Math.max(1,Math.round(gap/(r.size*.5))))}s+=it.s;last=it.x+it.w}return s.replace(/\s+$/,'')}
function words(r){const out=[];for(const it of r.items){const tot=[...it.s].reduce((a,c)=>a+CW(c),0)||1;let x=it.x;let cur='',cx=x;for(const c of it.s){const w=CW(c)/tot*it.w;if(c===' '){if(cur)out.push({w:cur,x:cx});cur='';x+=w;cx=x;continue}if(!cur)cx=x;cur+=c;x+=w}if(cur)out.push({w:cur,x:cx})}for(let k=out.length-1;k>0;k--){if(/^[m7]$/.test(out[k].w)&&/^[A-G][#b]?$/.test(out[k-1].w)){out[k-1].w+=out[k].w;out.splice(k,1)}}return out}
function chordRow(r){const ws=words(r);if(!ws.length)return null;let n=0;for(const w of ws){if(isRepeat(w.w)||w.w==='|'||w.w==='-'||w.w==='/')continue;const c=chordTok(w.w);if(!c)return null;n++}return n?ws:null}
function lyricChars(r){const ch=[];let lastEnd=null;for(const it of r.items){if(lastEnd!==null&&it.x-lastEnd>r.size*.2)ch.push({c:' ',x:lastEnd});const tot=[...it.s].reduce((a,c)=>a+CW(c),0)||1;let x=it.x;for(const c of it.s){ch.push({c,x});x+=CW(c)/tot*it.w}lastEnd=it.x+it.w}return ch}
function merge(cws,lr){const ch=lyricChars(lr);let s=ch.map(o=>o.c).join('');const ins=[];
  for(const w of cws){if(isRepeat(w.w)||/^[|/-]$/.test(w.w))continue;const name=chordTok(w.w)+(w.w.includes('*')?'*':'');let k=ch.findIndex(o=>o.x>=w.x-1.5);if(k<0)k=ch.length;const k0=k;while(k<ch.length&&ch[k].c===' '&&ch[k+1]&&ch[k+1].c!==' ')k++;if(k<ch.length&&ch[k].c!==' '){let ws=k;while(ws>0&&ch[ws-1].c!==' ')ws--;let we=k;while(we<ch.length&&ch[we].c!==' ')we++;if(k-ws<=(we-ws)/2)k=ws;else if(we-k<=2&&we<ch.length)k=we+1}if(ins.some(q=>q[0]===k))k=k0;ins.push([k,name,ins.length])}
  ins.sort((a,b)=>b[0]-a[0]||b[2]-a[2]);for(const [k,n] of ins){if(k>s.length)s=s.padEnd(k,' ');s=s.slice(0,k)+'['+n+']'+s.slice(k)}return s}

function parseRhythm(txt){let out='';for(const tk of txt.split(/[\s\/]+/)){if(!tk)continue;if(/^[BbHhDdUuXxVv-]+$/.test(tk)&&!/^(de|du)$/i.test(tk)&&!(/^x$/i.test(tk)&&!out)){out+=tk.replace(/-/g,'').replace(/[BbDd]/g,'D').replace(/[HhUu]/g,'U').replace(/[Xx]/g,'X').replace(/[Vv]/g,'')}else if(out)break}return out}

function songsFromPages(pages,RHY){
  const songs=[];let cur=null;
  const start=(title,artist)=>{cur={title,artist,capo:0,key:'',bpm:90,sig:'4/4',chords:[],strum:'',rhythmNote:'',lines:[],tab:[],notes:[]};songs.push(cur)};
  const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
  const sizes=pages.flatMap(p=>p.items.filter(i=>i.s.trim()).map(i=>i.size)).sort((a,b)=>a-b);const med=sizes[Math.floor(sizes.length/2)]||11;
  pages.forEach((pg,pi)=>{const rows=rowsOfPage(pg);let firstRow=true;
    for(let i=0;i<rows.length;i++){const r=rows[i];if(r.colbreak){if(cur)cur.lines.push('');continue}
      const txt=rowText(r).trim();if(!txt)continue;
      // titre
      const tm=/^«\s*(.+?)\s*»\s*(?:de\s+)?(.*)$/.exec(txt);const openT=!tm&&/^«/.test(txt)&&txt.length<80;
      if(tm||openT||((firstRow||r.y>pg.H*.9)&&r.size>=med*1.3&&!chordRow(r)&&txt.length<80)){firstRow=false;let title=tm?tm[1]:txt.replace(/^«\s*/,''),artist=tm?tm[2].trim():'';if(!artist&&/\s[-–]\s/.test(title)){const q=title.split(/\s[-–]\s/);artist=q[0].trim();title=q.slice(1).join(' - ').trim()}
        if(tm&&!tm[2]&&i+1<rows.length){/* titre sur deux lignes */}
        if(!cur||norm(cur.title)!==norm(title))start(title,artist);continue}
      firstRow=false;if(!cur)start('Sans titre','');
      // méta
      if(/^(ou\s+)?accords\s*:/i.test(txt)||/^rythme\s*:/i.test(txt)||/capo/i.test(txt)&&txt.length<70&&!chordRow(r)||/^tabs?\s*:?$/i.test(txt)){
        if(/^ou\s+accords/i.test(txt)){cur.notes.push(txt.replace(/\s{2,}/g,'  '));continue}
        const cm=/capo[^\d\n]{0,12}(\d{1,2})/i.exec(txt);if(cm&&+cm[1]<=12)cur.capo=+cm[1];
        const rm=/rythme\s*:\s*(.*?)(?:\s{2,}capo.*)?$/i.exec(txt);if(rm&&rm[1].trim()){cur.rhythmNote+=(cur.rhythmNote?' / ':'')+rm[1].trim().replace(/\s{2,}/g,'  ')}
        const am=/accords\s*:\s*(.*?)(?:rythme|$)/i.exec(txt);if(am)am[1].replace(/capo[^\d]*\d+\s*\w*/i,'').split(/\s+/).forEach(w=>{const c=chordTok(w);if(c&&!cur.chords.includes(c))cur.chords.push(c)});
        continue}
      // tablature
      if(isTabLine(r)){const t=r.items.map(x=>x.s).join('').replace(/\s+/g,'');
        const prev=rows[i-1];if(prev&&!prev.colbreak&&!isTabLine(prev)){const pt=rowText(prev).trim();const sn=sectName(pt);const cr=chordRow(prev);if(cur.tab.length)cur.tab.push('');if(sn)cur.tab.push(sn.name);else if(cr)cur.tab.push(cr.map(w=>w.w).join(' '));
          if((sn||cr)&&cur.lines.length&&cur.lines[cur.lines.length-1]===cur._lastPushed)cur.lines.pop()}
        cur.tab.push(t);continue}
      // section
      const sn=sectName(txt);if(sn){cur.lines.push('');cur.lines.push('## '+sn.name);cur._lastPushed='## '+sn.name;if(sn.rest)cur.lines.push('('+sn.rest.replace(/^\(|\)$/g,'')+')');continue}
      // accords
      const cw=chordRow(r);
      if(cw){const nx=rows[i+1];if(nx&&!nx.colbreak&&!isTabLine(nx)&&!chordRow(nx)&&!sectName(rowText(nx).trim())&&Math.abs(r.y-nx.y)<r.size*2.4&&!/^«/.test(rowText(nx).trim())){const s=merge(cw,nx);cur.lines.push(s);cur._lastPushed=s;i++;continue}
        const s=cw.filter(w=>!/^[|/-]$/.test(w.w)).map(w=>isRepeat(w.w)?w.w:'['+chordTok(w.w)+(w.w.includes('*')?'*':'')+']').join('   ');cur.lines.push(s);cur._lastPushed=s;continue}
      if(/^[^\w\d]{1,2}$/.test(txt))continue;if(/[-|]/.test(txt)&&(txt.match(/ /g)||[]).length>txt.length*.35)continue;const bm=/^\[([^\]]+)\]$/.exec(txt);if(bm&&!chordTok(bm[1])){cur.lines.push('');cur.lines.push('## '+bm[1]);continue}
      const tx=txt.replace(/\[([^\]]*)\]/g,'($1)');cur.lines.push(tx);cur._lastPushed=tx}
  });
  return songs.filter(s=>s.lines.join('').replace(/\s|#/g,'').length>40||s.tab.length).filter(s=>!(s.title==='Sans titre'&&s.lines.join('').length<200)).map(s=>{
    let L=s.lines.join('\n').replace(/\n{3,}/g,'\n\n').trim().split('\n');
    // sections vides suivies d'une autre section : on garde (reprise)
    const ly=L.join('\n');
    const det=[];ly.replace(/\[([^\]]+)\]/g,(m,c)=>{c=c.replace('*','');if(!det.includes(c))det.push(c)});
    det.forEach(c=>{if(!s.chords.includes(c))s.chords.push(c)});
    let strum='';const letters=parseRhythm(s.rhythmNote.split('/').length>2?s.rhythmNote:s.rhythmNote);
    if(letters&&RHY){const hit=RHY.find(r=>r.p.replace(/[-X]/g,'')===letters);if(hit){strum=hit.p;s.sig=hit.sig}else if(letters.length<=8)strum=[...letters].map(c=>c).join('').padEnd(8,'-')}
    if(/^que du bas/i.test(s.rhythmNote.trim()))strum='D-D-D-D-';
    return {title:s.title,artist:s.artist,capo:s.capo,key:s.chords[0]||'',bpm:90,sig:s.sig,status:'apprendre',diff:1,chords:s.chords,strum:strum||'D-DU-UDU',rhythmNote:s.rhythmNote,lyrics:ly,tab:s.tab.join('\n'),tabImg:'',notes:s.notes.join('\n'),link:'',played:0,last:''}});
}
async function readPdf(src,pdfjs,onProgress){const doc=await pdfjs.getDocument(src).promise;const pages=[];
  for(let n=1;n<=doc.numPages;n++){const p=await doc.getPage(n);const vp=p.getViewport({scale:1});const tc=await p.getTextContent();
    pages.push({W:vp.width,H:vp.height,items:tc.items.filter(i=>i.str!==undefined).map(i=>({s:i.str,x:i.transform[4],y:i.transform[5],w:i.width,size:Math.hypot(i.transform[2],i.transform[3])||i.height}))});if(onProgress)onProgress(n,doc.numPages)}
  return pages}
const api={readPdf,songsFromPages,chordTok,setMeasure:f=>{CW=f}};
if(typeof module!=='undefined')module.exports=api;else root.PdfSong=api;
})(typeof window!=='undefined'?window:globalThis);
