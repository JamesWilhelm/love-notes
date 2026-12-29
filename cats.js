/* Every cat in the app is drawn here. */
const FURS = [
  {n:'Marmalade', f:'#F4A552', d:'#D9782A', b:'#FFEBD3', e:'#571228', stripes:1},
  {n:'Tuxedo',    f:'#4A3D4D', d:'#33283A', b:'#FFFFFF', e:'#FFE27A', bib:1, dark:1},
  {n:'Smoky',     f:'#A9B1C2', d:'#7C869C', b:'#EEF1F7', e:'#571228', stripes:1},
  {n:'Calico',    f:'#FFFDF8', d:'#4A3D4D', b:'#FFFFFF', e:'#571228', patches:1},
  {n:'Mocha',     f:'#F8E8D2', d:'#80594A', b:'#80594A', e:'#4C8FC4', mask:1},
  {n:'Snowball',  f:'#FFFDF8', d:'#F3DAD8', b:'#FFFFFF', e:'#571228'}
];
const STICKERS = [['cupid','Cupid'],['love','Smitten'],['struck','Struck'],['mail','Mail cat'],['kiss','Kiss'],['hug','Cuddle'],['shy','Shy'],['sleepy','Sleepy']];
const INK = '#571228', RED = '#D8274A';
const heart = (x,y,s,c=RED,o='') => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 9C-14 0-10-10-4-10-1-10 0-7 0-6 0-7 1-10 4-10 10-10 14 0 0 9Z" fill="${c}" ${o}/>`;
const OUT = `stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;

function catBody(k, mood){
  const c = FURS[k] || FURS[0], face = c.dark ? '#FFE9CF' : INK;
  const wings = mood==='cupid' ? `<g fill="#fff" ${OUT}>
    <path d="M40 76C22 56 6 58 5 68c-1 7 5 9 8 8-4 6 1 11 7 9-1 6 8 9 14 3Z"/>
    <path d="M80 76c18-20 34-18 35-8 1 7-5 9-8 8 4 6-1 11-7 9 1 6-8 9-14 3Z"/></g>` : '';
  const tail = `<path d="M82 104c20 4 26-10 19-21" fill="none" stroke="${INK}" stroke-width="12" stroke-linecap="round"/><path d="M82 104c20 4 26-10 19-21" fill="none" stroke="${c.mask?c.d:c.f}" stroke-width="7" stroke-linecap="round"/>`;
  const body = `<path d="M33 112C27 84 40 64 60 64s33 20 27 48Z" fill="${c.f}" ${OUT}/>
    <path d="M47 111c-3-20 2-32 13-32s16 12 13 32Z" fill="${c.mask?'#FFF6EA':c.b}"/>
    ${c.patches?`<path d="M78 74c8 8 11 20 10 34-9-4-15-20-10-34Z" fill="#F4A552"/>`:''}
    <g fill="${c.mask?c.d:(c.bib?'#fff':c.f)}" ${OUT}><ellipse cx="48" cy="111" rx="9" ry="6"/><ellipse cx="72" cy="111" rx="9" ry="6"/></g>`;
  const ear = c.mask||c.patches ? c.d : c.f;
  const ears = `<g ${OUT}><path d="M32 36 30 11q0-5 5-3l19 13Z" fill="${c.patches?'#F4A552':ear}"/><path d="M88 36l2-25q0-5-5-3L66 21Z" fill="${ear}"/></g>
    <path d="M36 27l-1-12 10 7ZM84 27l1-12-10 7Z" fill="#FF9DB0"/>`;
  const head = `<ellipse cx="60" cy="43" rx="33" ry="27" fill="${c.f}" ${OUT}/>
    ${c.stripes?`<path d="M60 18v9M52 19l1 7M68 19l-1 7M29 42l7 1M29 49l7-1M91 42l-7 1M91 49l-7-1" stroke="${c.d}" stroke-width="3.4" stroke-linecap="round"/>`:''}
    ${c.patches?`<path d="M31 32C35 22 44 18 55 17c1 12-6 22-22 22Z" fill="#F4A552"/><path d="M68 17c12 2 20 8 23 18-10 4-22-4-23-18Z" fill="${c.d}"/>`:''}
    ${c.mask?`<ellipse cx="60" cy="49" rx="20" ry="16" fill="${c.d}" opacity=".45"/>`:''}
    <ellipse cx="60" cy="55" rx="13" ry="9" fill="${c.mask?'#FFF6EA':c.b}"/>`;
  const eye = x => `<ellipse cx="${x}" cy="42" rx="5.2" ry="6.4" fill="${c.e}"/>${c.dark||c.mask?`<ellipse cx="${x}" cy="42.5" rx="3" ry="5" fill="#2A1420"/>`:''}<circle cx="${x+1.6}" cy="39.4" r="1.9" fill="#fff"/>`;
  const line = d => `<path d="${d}" fill="none" stroke="${face}" stroke-width="3" stroke-linecap="round"/>`;
  const happy = line('M40 43q6-8 12 0M68 43q6-8 12 0'), shut = line('M40 41q6 6 12 0M68 41q6 6 12 0');
  const eyes = {love:heart(46,42,.78)+heart(74,42,.78), struck:heart(46,42,.62)+heart(74,42,.62), kiss:eye(46)+line('M68 43q6-7 12 0'),
    shy:shut, sleepy:shut, mail:happy}[mood] || eye(46)+eye(74);
  const mouth = mood==='kiss' ? `<path d="M58 57q6 1 1 3.500q5 1-1 4" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`
    : `<path d="M53 57q3.500 5 7 0q3.500 5 7 0" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`;
  const snout = `<path d="M56.500 50h7L60 54.500Z" fill="#F0627E" stroke="#F0627E" stroke-width="2" stroke-linejoin="round"/>${mouth}
    <g fill="#FF7F9A" opacity="${mood==='shy'?.95:.6}"><ellipse cx="37" cy="52" rx="6" ry="4"/><ellipse cx="83" cy="52" rx="6" ry="4"/></g>
    <path d="M26 50l-13-2M26 55l-12 3M94 50l13-2M94 55l12 3" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>`;
  const paw = (x,y) => `<ellipse cx="${x}" cy="${y}" rx="7.500" ry="6.500" fill="${c.mask?c.d:(c.bib?'#fff':c.f)}" ${OUT}/>`;
  const prop = {
    cupid:`<path d="M92 62q25 21 0 42" fill="none" stroke="${INK}" stroke-width="6.500" stroke-linecap="round"/><path d="M92 62q25 21 0 42" fill="none" stroke="#FFD36B" stroke-width="3" stroke-linecap="round"/>
      <path d="M92 62 73 83l19 21" fill="none" stroke="${INK}" stroke-width="1.6"/><path d="M66 83h42" stroke="${INK}" stroke-width="3"/>${heart(110,83,.7,RED,`stroke="${INK}" stroke-width="2.500"`)}${paw(73,83)}${paw(98,83)}`,
    struck:`<g transform="rotate(-20 60 86)">${heart(60,87,1.7,RED,`stroke="${INK}" stroke-width="1.500"`)}<path d="M24 86h22M76 86h22" stroke="${INK}" stroke-width="3.200" stroke-linecap="round"/><path d="M22 80l6 6-6 6M28 80l6 6-6 6" stroke="${RED}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M95 80l9 6-9 6Z" fill="#FFD36B" ${OUT}/></g>`,
    mail:`<g transform="rotate(-5 60 89)"><rect x="37" y="75" width="46" height="29" rx="3" fill="#fff" ${OUT}/><path d="M38 77l22 16 22-16" fill="none" ${OUT}/>${heart(60,92,.72)}</g>${paw(37,92)}${paw(83,90)}`,
    kiss:heart(98,28,.95)+heart(110,12,.55,'#FF7F9A'),
    love:heart(16,18,.7,'#FF7F9A')+heart(106,20,.85)+heart(60,90,1.15,RED,`stroke="${INK}" stroke-width="2.200"`)+paw(47,92)+paw(73,92),
    shy:paw(49,68)+paw(71,68),
    sleepy:`<g fill="none" stroke="${RED}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M96 24h9l-9 10h9M108 7h7l-7 8h7"/></g>`
  }[mood] || '';
  return wings+tail+body+ears+head+eyes+snout+prop;
}
function catSVG(k, mood, other){
  const inner = mood==='hug'
    ? `<g transform="translate(-9 27) rotate(6 40 50) scale(.74)">${catBody(k,'shy').replace(/<ellipse cx="(49|71)" cy="68"[^>]*>/g,'')}</g><g transform="translate(41 27) rotate(-6 40 50) scale(.74)">${catBody(other??1,'mail').replace(/<g transform="rotate\(-5[\s\S]*$/,'')}</g>${heart(60,18,1.3,RED,`stroke="${INK}" stroke-width="2"`)}`
    : catBody(k, mood);
  return `<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">${inner}</svg>`;
}
