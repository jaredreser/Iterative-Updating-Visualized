import {story,states,stateFor,lineFor} from './story.js';

const $=id=>document.getElementById(id);

export function createNarrative({jump,suspend}){
  const book=$('storyBook'),pages=book.querySelector('.pages');
  const lines=story.map(({word,letter},i)=>{
    const row=document.createElement('button');
    row.type='button';
    row.className='story-line';
    const name=document.createElement('strong');
    const code=document.createElement('span');
    code.textContent=letter;
    name.append(code,word);
    const line=document.createElement('span');
    line.textContent=lineFor(i);
    const set=document.createElement('small');
    set.textContent=states[stateFor(i)];
    set.setAttribute('aria-label','Active ensembles '+[...set.textContent].join(', '));
    row.append(name,line,set);
    row.onclick=()=>{
      book.close();
      jump(i);
    };
    $('lines').append(row);
    return row;
  });
  let cue=0;
  $('readStory').onclick=()=>{
    suspend(true);
    book.showModal();
    const offset=lines[cue].getBoundingClientRect().top-pages.getBoundingClientRect().top;
    pages.scrollTop=cue===0?0:pages.scrollTop+offset-pages.clientHeight*.26;
  };
  book.addEventListener('close',()=>suspend(false));
  book.onclick=e=>{
    if(e.target!==book)return;
    const rect=book.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)book.close();
  };
  $('priorLine').onclick=()=>jump(cue-1);
  $('nextLine').onclick=()=>jump(cue+1);
  return function showLine(i){
    lines[cue].removeAttribute('aria-current');
    cue=i;
    lines[cue].setAttribute('aria-current','step');
    $('narrative').hidden=false;
    $('stateNo').textContent='State '+(stateFor(cue)+1)+' / '+states.length;
    $('thought').textContent='“'+lineFor(cue)+'”';
    $('priorLine').disabled=cue===0;
    const action=cue===story.length-1?'Restart story':'Next thought';
    $('nextLine').title=action;
    $('nextLine').setAttribute('aria-label',action);
  };
}
