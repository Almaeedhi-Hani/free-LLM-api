const {test}=require('node:test');
const assert=require('node:assert/strict');
const {selectCompactFaqPreview}=require('../.market-handoff-test-build/compact-faq-preview.js');
const rows=Object.freeze([
 {id:'first',a:'تحقّق من ملاحظة الطلب.'},
 {id:'alias',a:' تحقّق من  ملاحظة الطلب. '},
 {id:'register',a:'ابدأ من بوابة الوزارة.'},
 {id:'docs',a:'راجع قائمة المستندات.'},
]);
test('default preview promotes the next distinct existing answer without changing IDs',()=>{
 assert.deepEqual(selectCompactFaqPreview(rows,3,true),[rows[0],rows[2],rows[3]]);
 assert.deepEqual(selectCompactFaqPreview(rows,8,true),[rows[0],rows[2],rows[3]]);
 assert.deepEqual(selectCompactFaqPreview(rows,0,true),[]);
});
test('search and non-target previews keep ordinary slicing and original records',()=>{
 assert.deepEqual(selectCompactFaqPreview(rows,3,false),rows.slice(0,3));
 assert.equal(rows[1].id,'alias');
});
