
(()=>{
 const code=document.getElementById('px78-code'), paper=document.getElementById('px78-paper');
 const examples={article:{source:[['\\documentclass','{article}'],['\\usepackage','{xepersian}'],['\\settextfont','{Amiri}'],['',''],['\\begin','{document}'],['\\section','{مقدمه}'],['','متن علمی به زبان فارسی.'],['\\end','{document}']],title:'۱. مقدمه',body:'متن علمی به زبان فارسی.'},equation:{source:[['\\documentclass','{article}'],['\\usepackage','{xepersian}'],['\\settextfont','{Amiri}'],['',''],['\\begin','{document}'],['\\section','{معادله}'],['','یک رابطهٔ ساده:'],['','\\[ E=mc^2 \\]'],['\\end','{document}']],title:'۱. معادله',body:'یک رابطهٔ ساده:',eq:true}};
 document.querySelectorAll('[data-px78]').forEach(btn=>btn.addEventListener('click',()=>{
  const example=examples[btn.dataset.px78];if(!example||!code||!paper)return;
  document.querySelectorAll('[data-px78]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
  code.replaceChildren();example.source.forEach(([command,rest],i)=>{if(i)code.append('\n');const span=document.createElement('span');span.className='px78-command';span.textContent=command;code.append(span,rest)});
  const title=document.createElement('h3'), body=document.createElement('p');title.textContent=example.title;body.textContent=example.body;paper.replaceChildren(title,body);
  if(example.eq){const eq=document.createElement('p');eq.className='px78-equation';eq.append('E = mc');const sup=document.createElement('sup');sup.textContent='2';eq.append(sup);paper.append(eq)}
 }));
})();
