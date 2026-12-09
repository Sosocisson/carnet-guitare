/* Lecture d'un PDF de partitions : reconstruit les lignes, les colonnes,
   place les accords sur les paroles et découpe le recueil en chansons. */
(function(root){
const SECT={verse:'Couplet',chorus:'Refrain','pre-chorus':'Pré-refrain',prechorus:'Pré-refrain',bridge:'Pont',intro:'Intro',outro:'Outro',solo:'Solo',interlude:'Interlude',instrumental:'Instrumental',couplet:'Couplet',refrain:'Refrain',refain:'Refrain','pré-refrain':'Pré-refrain','pre-refrain':'Pré-refrain','pré refrain':'Pré-refrain','pre refrain':'Pré-refrain',pont:'Pont',fin:'Fin',pause:'Pause',ending:'Fin',hook:'Refrain',final:'Final'};
const QOK=/^(m|M|M7|M6|7|m7|6|m6|sus2|sus4|dim|maj7|aug|add9|9|m9|5|7sus4|11|13|maj9|M7|7M)?$/;
function chordTok(w){w=w.replace(/[*()|]/g,'');if(!w)return null;if(/^[a-g][#b]?(?:\d+|m\d+|sus\d|add\d|maj\d)$/.test(w))w=w[0].toUpperCase()+w.slice(1);const m=/^([A-G])([#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(w);if(!m||!QOK.test(m[3]))return null;let q=m[3].replace(/^M(?!aj)/,'m');return m[1]+m[2]+q+(m[4]?'/'+m[4]:'')}
const isRepeat=w=>/^\(?x\d\)?$/i.test(w);
// largeur relative des caractères (police sans empattement)
let CW=c=>/[il.,'’:;!|]/.test(c)?.28:/[ fjrtI()\-]/.test(c)?.36:/[mwMW]/.test(c)?.85:/[A-Z]/.test(c)?.66:.52;
function sectName(t){const s=t.trim();const m=/^([A-Za-zÀ-ÿ\- ]+?)\s*(\d*)\s*:\s*(.*)$/.exec(s)||/^\[\s*([A-Za-zÀ-ÿ\- ]+?)\s*(\d*)\s*\]\s*(.*)$/.exec(s);if(!m)return null;const k=m[1].toLowerCase().trim();if(!SECT[k])return null;return {name:SECT[k]+(m[2]?' '+m[2]:''),rest:m[3].trim()}}

function headerOf(t){let m=/^[«‹<]+\s*(.+?)\s*[»>›]+\s*[—–\-]+\s*(.+)$/.exec(t);
  if(m){let ti=m[1],ar=m[2];const suite=/\(\s*suite\s*\)/i.test(ar);ar=ar.replace(/\(\s*suite\s*\)/i,'').trim();ti=ti.replace(/\s*[-–]\s*tablature$/i,'').trim();return {title:ti,artist:ar,suite}}
  m=/^(.+?)\s+(?:chords?|tabs?|accords?)\s+by\s+(.+)$/i.exec(t);if(m)return {title:m[1].trim(),artist:m[2].replace(/\s*[(\[{|<]\S?\)?$/,'').trim(),wrap:true};
  return null}
const nWords=t=>t.split(/\s+/).filter(w=>/[A-Za-zÀ-ÿ]{2,}/.test(w)).length,nLong=t=>t.split(/\s+/).filter(w=>/[A-Za-zÀ-ÿ]{3,}/.test(w)).length;
function tabish(t){const s=t.replace(/\s/g,'');if(s.length<8)return false;const d=(s.match(/-/g)||[]).length;
  if(d>=6&&((s.match(/[-|0-9hpbrx\/\\~()=_.]/g)||[]).length/s.length)>=.7)return true;
  if(s.length>=12&&((s.match(/[-|0-9IlLT1=_.~\/\\ÉÈS]/g)||[]).length/s.length)>=.85&&!/[a-z]{3}/.test(s))return true;
  if(/-{4,}/.test(t)&&/\|/.test(t))return true;
  if(/-{3,}/.test(t)&&(/\|/.test(t)||(t.match(/\d/g)||[]).length>=2))return true;
  if(/^[\w .,'-]{0,14}\s*\|$/.test(t.trim())&&!/[a-z]{4}/.test(t))return true;
  return /^[A-Za-z]?\|[-\d|hpbrx\/\\~()=_.\sIl]{5,}$/.test(t.trim())}
const lev=(a,b)=>{const d=[];for(let i=0;i<=a.length;i++){d[i]=[i];for(let j=1;j<=b.length;j++)d[i][j]=i?0:j}for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[a.length][b.length]};
const sameTitle=(a,b)=>{const x=a.toLowerCase().replace(/[^a-z0-9à-ÿ]/g,''),y=b.toLowerCase().replace(/[^a-z0-9à-ÿ]/g,'');return x===y||(x.length>=6&&lev(x,y)<=2)};
function fixOcr(s){return s.replace(/\blL'm\b/g,"I'm").replace(/\b([A-Za-z]{2,})II\b/g,'$1ll').replace(/<\/?[a-z]+>/gi,'').replace(/(\w)['’]1l\b/g,"$1'll").replace(/\bl'(m|ll|ve|d)\b/g,"I'$1").replace(/[ \t]+$/gm,'')}
function rowsOfPage(pg){
  if(pg.ocr){const m=new Map();for(const it of pg.items){if(!m.has(it.ln))m.set(it.ln,[]);m.get(it.ln).push(it)}
    return [...m.entries()].sort((p,q)=>p[0]-q[0]).map(e=>e[1]).map(a=>{a.sort((p,q)=>p.x-q.x);return {y:a[0].y,size:Math.max(...a.map(i=>i.size)),items:a}})}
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
  const start=(title,artist)=>{if(globalThis.DBG)console.log("START",JSON.stringify(title),"p",globalThis.DBGP);cur={title,artist,capo:0,key:'',bpm:90,sig:'4/4',chords:[],strum:'',rhythmNote:'',lines:[],tab:[],notes:[],tabRegions:[]};songs.push(cur)};
  const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
  const sizes=pages.flatMap(p=>p.items.filter(i=>i.s.trim()).map(i=>i.size)).sort((a,b)=>a-b);const med=sizes[Math.floor(sizes.length/2)]||11;
  const isFooter=t=>/^GUITARE\s*[\/|]\s*ACCORDS/i.test(t);
  const docFooter=pages.filter(pg=>rowsOfPage(pg).some(r=>isFooter(rowText(r).trim()))).length>=3;
  const hk=pages.map(pg=>{const rs=rowsOfPage(pg).filter(r=>!isFooter(rowText(r).trim()));for(let j=1;j<=3&&j<rs.length;j++){const t=rowText(rs[j]).trim();if(/^[·•:+|\-–\s]*suite$/i.test(t))return {n:j-1,title:rs.slice(0,j-1).map(q=>rowText(q).trim()).join(' ')};if(/[\s·•:+|\-–]suite$/i.test(t)&&t.length>6)return {n:j,title:rs.slice(0,j).map(q=>rowText(q).trim()).join(' ')}}return null});
  pages.forEach((pg,pi)=>{globalThis.DBGP=pi+1;const rows=rowsOfPage(pg);let firstRow=true,mode=null,lastTabY=null,prevRow=null;const ocr=!!pg.ocr;
    if(docFooter){for(let k=rows.length-1;k>=0;k--){const t=rowText(rows[k]).trim();if(isFooter(t)||(k>=rows.length-2&&/^\d{1,3}$/.test(t)))rows.splice(k,1)}
      if(rows.length){const nt=hk[pi]?hk[pi].n:hk[pi+1]?(()=>{const t2=hk[pi+1].title;for(let q=1;q<=Math.min(3,rows.length);q++)if(sameTitle(rows.slice(0,q).map(z=>rowText(z).trim()).join(' '),t2))return q;return hk[pi+1].n})():(()=>{const a=rowText(rows[0]).trim().split(/\s+/),b=rows[1]?rowText(rows[1]).trim().split(/\s+/):[];return a.length===1&&b.length===1&&rows[1].size>=rows[0].size*.95?2:1})();
        let ti=rows.slice(0,nt).map(q=>rowText(q).trim()).join(' '),k=nt;
        let ar=rows[k]?rowText(rows[k]).trim():'';k++;let suite=/(?:^|[\s·•:+|\-–])suite\s*$/i.test(ar);ar=ar.replace(/\s*[·•:+|\-–]?\s*suite\s*$/i,'').trim();
        if(rows[k]&&/^[·•:+|\-–\s]*suite$/i.test(rowText(rows[k]).trim())){suite=true;k++}
        const tabT=/\s*[-–]\s*tablature\b.*$/i.test(ti);if(tabT){ti=ti.replace(/\s*[-–]\s*tablature\b.*$/i,'').trim();if(cur&&sameTitle(cur.title,ti))suite=true}
        let film='';const sl=ar.indexOf(' / ');if(sl>0){film=ar.slice(0,sl);ar=ar.slice(sl+3)}
        if(!(cur&&(suite||sameTitle(cur.title,ti)))){start(ti.replace(/\s+/g,' '),ar);if(film)cur.notes.push('Film / album : '+film)}
        rows.splice(0,k);firstRow=false}}
    for(let i=0;i<rows.length;i++){const r=rows[i];if(r.colbreak){if(cur)cur.lines.push('');continue}
      const txt=rowText(r).trim();if(!txt)continue;
      const pr=prevRow;prevRow={y:r.y,t:txt};
      // en-têtes reconnus (« Titre » — Artiste, Titre Chords by Artiste)
      {const hd=headerOf(txt);if(hd){firstRow=false;mode=null;lastTabY=null;let {title,artist}=hd;
        if(hd.wrap&&i+1<rows.length){const nx=rows[i+1];const nt=nx&&!nx.colbreak?rowText(nx).trim():'';if(/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’\- ]{1,30}$/.test(nt)&&!chordRow(nx)&&!sectName(nt)&&Math.abs(nx.size-r.size)<r.size*.4&&!/^(chords|accords|difficulty|tuning|key)\b/i.test(nt)){artist=(artist+' '+nt).trim();i++}}
        if(hd.suite&&cur)continue;if(!cur||norm(cur.title)!==norm(title))start(title,artist);continue}}
      if(/^page\s*\d+\s*[\/l]\s*\d+$/i.test(txt))continue;
      // titre
      const tm=/^«\s*(.+?)\s*»\s*(?:de\s+)?(.*)$/.exec(txt);const openT=!tm&&/^«/.test(txt)&&txt.length<80;
      if(!docFooter&&(tm||openT||(!ocr&&(firstRow||r.y>pg.H*.9)&&r.size>=med*1.3&&!chordRow(r)&&txt.length<80))){firstRow=false;let title=tm?tm[1]:txt.replace(/^«\s*/,''),artist=tm?tm[2].trim():'';if(!artist&&/\s[-–]\s/.test(title)){const q=title.split(/\s[-–]\s/);artist=q[0].trim();title=q.slice(1).join(' - ').trim()}
        if(tm&&!tm[2]&&i+1<rows.length){/* titre sur deux lignes */}
        if(!cur||norm(cur.title)!==norm(title))start(title,artist);continue}
      firstRow=false;if(!cur)start('Sans titre','');
      if(/^(difficulty|difficulté)\s*:/i.test(txt))continue;
      if(/https?:|www\.|youtube|\.com\b/i.test(txt))continue;
      {const tk=/^tonalit[ée](?:\s+indiqu[ée]e)?\s*:\s*([A-G][#b]?m?)\b/i.exec(txt);if(tk){cur.key=tk[1][0].toUpperCase()+tk[1].slice(1);continue}}
      if(/^accordage\s+standard\s*:/i.test(txt)){cur.notes.push(txt.replace(/^accordage\s+standard\s*:\s*/i,'Version : '));continue}
      {const km=/^key\s*:\s*([A-G][#b]?m?)\b/i.exec(txt);if(km){cur.key=km[1][0].toUpperCase()+km[1].slice(1);continue}}
      if(/^(strumming pattern|suggested pattern|alternative\b)/i.test(txt)){mode='rhythm';const bm=/(\d{2,3})\s*bpm/i.exec(txt);if(bm&&!cur.bpmSet){cur.bpm=+bm[1];cur.bpmSet=true}continue}
      if(/picking pattern|^\(?background part\)?:?$/i.test(txt))continue;
      if(/^(accords|chords)\s*:?\s*$/i.test(txt)){mode='chords';continue}
      if(/^(rythme|rhythm)\s*:?\s*$/i.test(txt)){mode='rhythm';continue}
      if(/\bbpm\b/i.test(txt)&&txt.length<45&&!chordRow(r)){const bm=/(\d{2,3})\s*bpm/i.exec(txt);if(bm&&!cur.bpmSet){cur.bpm=+bm[1];cur.bpmSet=true}continue}
      if(mode){const sn0=sectName(txt),bk=/^\[[^\]]+\]$/.test(txt),cw0=chordRow(r);
        if(mode==='chords'&&cw0&&!sn0){cw0.forEach(w=>{const c=chordTok(w.w);if(c&&!cur.chords.includes(c))cur.chords.push(c)});continue}
        if(!(sn0||bk||tabish(txt)||nLong(txt)>=4))continue;mode=null}
      if(ocr&&pr&&cur&&!tabish(txt)){const ms=pg.msz||r.size;
        if(pr.y-r.y>ms*9&&(/^\[[^\]]+\]$/.test(pr.t)||/^repeat/i.test(pr.t)||sectName(pr.t))){const L=cur.tabRegions;L.push({page:pi,top:pr.y-ms*.8,bot:r.y+ms*1.7,n:3,ms})}}
      if(ocr){const nx=rows[i+1],nxTab=nx&&!nx.colbreak&&tabish(rowText(nx).trim());
        const near=lastTabY!==null&&lastTabY.p===pi&&lastTabY.y>=r.y&&lastTabY.y-r.y<(pg.msz||r.size)*2.8;
        if(tabish(txt)||(nxTab&&!sectName(txt)&&(chordRow(r)||/^repeat/i.test(txt)||nWords(txt)<=2))||(near&&!sectName(txt)&&!/^\[/.test(txt)&&(nLong(txt)<3||chordRow(r)||/^repeat/i.test(txt)))||(/^repeat/i.test(txt)&&rows[i+2]&&tabish(rowText(rows[i+2]).trim()))){
          const ms=pg.msz||r.size,top=r.y+ms*.95,bot=r.y-ms*.55,L=cur.tabRegions,last=L[L.length-1];
          if(last&&last.page===pi&&last.bot-top<ms*2.6){last.top=Math.max(last.top,top);last.bot=Math.min(last.bot,bot);last.n++}else L.push({page:pi,top,bot,n:1,ms});
          lastTabY={p:pi,y:r.y};continue}
        if(lastTabY&&lastTabY.p===pi&&cur.tabRegions.length){const ms=pg.msz||r.size,gap=lastTabY.y-r.y;const lr=cur.tabRegions[cur.tabRegions.length-1];if(lr.page===pi&&gap>ms*3.4&&gap<ms*16){lr.bot=Math.min(lr.bot,r.y+ms*1.7)}lastTabY=null}}
      // méta
      if(/^(ou\s+)?accords\s*:/i.test(txt)||/^rythme\s*:/i.test(txt)||/capo/i.test(txt)&&txt.length<70&&!chordRow(r)||/^(tuning|accordage)\s*:/i.test(txt)||/^tabs?\s*:?$/i.test(txt)){
        if(/^ou\s+accords/i.test(txt)){cur.notes.push(txt.replace(/\s{2,}/g,'  '));continue}
        {const tu=/(?:tuning|accordage)\s*:\s*([^|]*)/i.exec(txt);if(tu){const tv=tu[1].replace(/\s{2,}/g,' ').trim();if(tv&&!/^e\s*a\s*d\s*g\s*b\s*e$/i.test(tv))cur.notes.push('Accordage : '+tv)}}
        const cm=/capo[^\d\n]{0,12}(\d{1,2})/i.exec(txt.replace(/case\s*[lI|](?!\w)/,'case 1').replace(/capo\s*:?\s*de\s+case/i,'capo : 4e case').replace(/capo\s*:?\s*[1Iil!|]\s*[rÈÉèé]e?\s+case/i,'capo : 1re case').replace(/sans\s+capo\s+ou\s+/i,''));if(cm&&+cm[1]<=12)cur.capo=+cm[1];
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
      if(ocr&&nLong(txt)===0&&txt.split(/\s+/).length>=2)continue;
      if(ocr&&txt.length<=2&&!chordRow(r))continue;
      if(/^[^\w\d]{1,2}$/.test(txt))continue;if(/[-|]/.test(txt)&&(txt.match(/ /g)||[]).length>txt.length*.35)continue;const bm=/^\[([^\]]+)\]$/.exec(txt);if(bm&&!chordTok(bm[1])){cur.lines.push('');cur.lines.push('## '+bm[1]);continue}
      const tx=(ocr?txt.replace(/ {2,}/g,' '):txt).replace(/\[([^\]]*)\]/g,'($1)').replace(/[\[\]]/g,'');cur.lines.push(tx);cur._lastPushed=tx}
  });
  return songs.filter(s=>s.lines.join('').replace(/\s|#/g,'').length>40||s.tab.length||s.tabRegions.filter(g=>g.n>=3).length).filter(s=>!(s.title==='Sans titre'&&s.lines.join('').length<200)).map(s=>{
    let L=s.lines.join('\n').replace(/\n{3,}/g,'\n\n').trim().split('\n');
    // sections vides suivies d'une autre section : on garde (reprise)
    const ly=fixOcr(L.join('\n'));
    const det=[];ly.replace(/\[([^\]]+)\]/g,(m,c)=>{c=c.replace('*','');if(!det.includes(c))det.push(c)});
    det.forEach(c=>{if(!s.chords.includes(c))s.chords.push(c)});
    let strum='';const letters=parseRhythm(s.rhythmNote.split('/').length>2?s.rhythmNote:s.rhythmNote);
    if(letters&&RHY){const hit=RHY.find(r=>r.p.replace(/[-X]/g,'')===letters);if(hit){strum=hit.p;s.sig=hit.sig}else if(letters.length<=8)strum=[...letters].map(c=>c).join('').padEnd(8,'-')}
    if(/^que du bas/i.test(s.rhythmNote.trim()))strum='D-D-D-D-';
    return {title:s.title,artist:s.artist,capo:s.capo,key:s.key||s.chords[0]||'',bpm:s.bpm||90,tabRegions:s.tabRegions.filter(g=>g.n>=3&&g.top-g.bot>=g.ms*5),sig:s.sig,status:'apprendre',diff:1,chords:s.chords,strum:strum||'D-DU-UDU',rhythmNote:s.rhythmNote,lyrics:ly,tab:s.tab.join('\n'),tabImg:'',notes:s.notes.join('\n'),link:'',played:0,last:''}});
}
async function readPdf(src,pdfjs,onProgress){const doc=await pdfjs.getDocument(src).promise;const pages=[];
  for(let n=1;n<=doc.numPages;n++){const p=await doc.getPage(n);const vp=p.getViewport({scale:1});const tc=await p.getTextContent();
    pages.push({W:vp.width,H:vp.height,items:tc.items.filter(i=>i.str!==undefined).map(i=>({s:i.str,x:i.transform[4],y:i.transform[5],w:i.width,size:Math.hypot(i.transform[2],i.transform[3])||i.height}))});if(onProgress)onProgress(n,doc.numPages)}
  return pages}
/* OCR : transforme les lignes de mots reconnues (image) en éléments de page, comme un vrai texte de PDF */
function pageFromOcr(lines,imgW,imgH,W,H){const sx=W/imgW,sy=H/imgH,items=[];
  let ln=0;for(const L of lines){ln++;const ws=(L.words||[]).filter(w=>w.text&&w.text.trim()&&(w.confidence===undefined||w.confidence>=0));if(!ws.length)continue;
    const ref=ws.filter(w=>!/^[|\[\]!Il1]$/.test(w.text.trim())).length?ws.filter(w=>!/^[|\[\]!Il1]$/.test(w.text.trim())):ws;const bots=ref.map(w=>w.bbox.y1).sort((a,b)=>a-b),hs=ref.map(w=>w.bbox.y1-w.bbox.y0).sort((a,b)=>a-b);const bot=bots[bots.length>>1],h=hs[hs.length>>1];
    const solo=ws.length===1;for(const w of ws){let t=w.text.trim();if(/^[€¢©Ç]$/.test(t))t='C';else if(solo&&t==='6')t='G';items.push({ln,s:t,x:w.bbox.x0*sx,w:(w.bbox.x1-w.bbox.x0)*sx,y:H-bot*sy,size:Math.max(4,h*sy/.8)})}}
  // deux colonnes ? une gouttière vide au milieu de presque toutes les lignes
  {const byLn=new Map();items.forEach(i=>{if(!byLn.has(i.ln))byLn.set(i.ln,[]);byLn.get(i.ln).push(i)});
   const cover=new Array(100).fill(0);items.forEach(i=>{for(let b=Math.floor(i.x/W*100);b<=Math.min(99,Math.floor((i.x+i.w)/W*100));b++)if(b>=0)cover[b]++});
   const nl=byLn.size;let g=-1;for(let b=40;b<=57&&g<0;b++){if(cover[b]+cover[b+1]+cover[b+2]<=nl*.05)g=b+1}
   if(g>=0&&nl>=14){const gx=(g+.5)/100*W;const sp=[...byLn.entries()].filter(([k,a])=>a.some(i=>i.x+i.w<=gx)&&a.some(i=>i.x>=gx)&&(()=>{const L=Math.max(...a.filter(i=>i.x+i.w<=gx).map(i=>i.x+i.w)),R=Math.min(...a.filter(i=>i.x>=gx).map(i=>i.x));return R-L>W*.06})());
     if(sp.length>=6){const first=Math.max(...sp.map(([k,a])=>a[0].y));items.forEach(i=>{if(i.y<first-1&&i.x>=gx)i.ln+=100000})}}}
  const sz=items.map(i=>i.size).sort((a,b)=>a-b);
  return {W,H,items,ocr:true,msz:sz[sz.length>>1]||10}}
const api={readPdf,songsFromPages,chordTok,pageFromOcr,setMeasure:f=>{CW=f}};
if(typeof module!=='undefined')module.exports=api;else root.PdfSong=api;
})(typeof window!=='undefined'?window:globalThis);
