import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement as h} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ModalForm} from '../../frontend/src/components.js';
const submit=()=>{};
test('ModalForm keeps action buttons outside scrolling body, inside form',()=>{
 const html=renderToStaticMarkup(h(ModalForm,{onSubmit:submit,children:[h('input',{key:'field',name:'name'}),h('div',{key:'actions',className:'form-actions'},h('button',{type:'submit'},'Simpan'))]}));
 assert.match(html,/<form class="modal-form"/);assert.match(html,/<div class="modal-body"><input name="name"\/><\/div><div class="modal-footer modal-actions">/);assert.match(html,/<button type="submit">Simpan<\/button>/);
});
test('ModalForm retains body content order and handles conditional children',()=>{
 const html=renderToStaticMarkup(h(ModalForm,{onSubmit:submit,children:[false,h('p',{key:'a'},'Pertama'),null,h('p',{key:'b'},'Kedua'),h('div',{key:'actions',className:'extra form-actions'},'Batal')]}));
 assert.ok(html.indexOf('Pertama')<html.indexOf('Kedua'));assert.equal((html.match(/modal-footer/g)||[]).length,1);
});
test('ModalForm does not invent footer without actions',()=>{
 const html=renderToStaticMarkup(h(ModalForm,{onSubmit:submit,children:h('p',null,'Isi')}));assert.ok(!html.includes('modal-footer'));assert.match(html,/modal-body/);
});
test('ModalForm keeps fields named in body and buttons in footer',()=>{
 const html=renderToStaticMarkup(h(ModalForm,{onSubmit:submit,children:[h('label',{key:'label'},'Alasan',h('textarea',{name:'reason'})),h('div',{key:'actions',className:'form-actions'},h('button',{type:'button'},'Batal'),h('button',{type:'submit'},'Simpan'))]}));
 assert.ok(html.indexOf('name="reason"')<html.indexOf('modal-footer'));assert.equal((html.match(/type="submit"/g)||[]).length,1);assert.equal((html.match(/type="button"/g)||[]).length,1);
});
