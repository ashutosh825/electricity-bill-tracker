// Browser shaping preserves conjuncts and vowel placement that jsPDF's Latin font cannot encode.
let devanagari;
export async function drawDistributor(doc, label, right, baseline, width) {
 if (/[\u0900-\u097f]/u.test(label)) {
  try {
   if (!devanagari) {
    const {default:url} = await import('@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-400-normal.woff2?url');
    devanagari = new FontFace('LedgerHindi', 'url("' + url + '")');
   }
   document.fonts.add(await devanagari.load());
  } catch (cause) {
   devanagari = null;
   throw new Error('Hindi font unavailable', {cause});
  }
 }
 const canvas = document.createElement('canvas');
 canvas.width = Math.round(width * 16);
 canvas.height = 128;
 const ctx = canvas.getContext('2d');
 ctx.font = '42px LedgerHindi, sans-serif';
 ctx.textAlign = 'right';
 ctx.fillStyle = '#fff';
 const max = canvas.width - 10;
 const lines = [''];
 for (const word of label.split(/\s+/u)) {
  const line = (lines.at(-1) + ' ' + word).trim();
  if (lines.length === 1 && lines[0] && ctx.measureText(line).width > max) lines.push(word);
  else lines[lines.length-1] = line;
 }
 lines.forEach((line,i)=>ctx.fillText(line,canvas.width-5,lines.length===1?80:48+i*60,max));
 doc.addImage(canvas.toDataURL(), 'PNG', right-width, baseline-5, width, 8);
}
