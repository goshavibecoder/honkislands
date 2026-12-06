import test from 'node:test';
import assert from 'node:assert/strict';
import {nightStory} from '../night-story.js';
import {CircusNight} from '../circus-night.js';
for(const choice of [0,1])test('Milo ending '+choice,()=>{
 const nodes={};
 globalThis.document={createElement:()=>({})};
 const get=id=>nodes[id]??={};
 const buttons=get('.file-choices');
 Object.defineProperty(buttons,'textContent',{set(){this.items=[]}});
 buttons.append=b=>buttons.items.push(b);
 const n=new CircusNight(),pos={x:-2.65,z:4.55};
 let phase;
 const story=nightStory(get,p=>phase=p,()=>{});
 story.reset();
 const click=()=>{story.update(n,pos);get('.night-task').onclick();assert.equal(phase,'file')};
 const pick=(i=0)=>buttons.items[i].onclick();
 click();pick();
 const code=[];
 for(n.feed=1;n.feed<=3;n.feed++){
  click();code.push(Number(get('.file-id').textContent.at(-1))-1);pick();
 }
 n.feed=0;pos.x=2.65;click();
 pick((code[0]+1)%4);pick(code[1]);pick(code[2]);
 assert.equal(get('.file-title').textContent,'Latch stuck');
 pick();code.forEach(pick);pick();
 pos.x=-2.65;click();pick(choice);
 assert.equal(phase,'play');
 assert.equal(choice?n.mime.next:n.red.next,Infinity);
 assert.match(story.ending(),choice?/poster/:/footprints/);
 story.reset();assert.match(story.ending(),/cabinet/);
});
