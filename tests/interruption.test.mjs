import {test} from 'node:test'
import assert from 'node:assert/strict'
import {beginSave,finishSave,pendingSaves,acknowledge} from '../src/diary/interruption.ts'

function storage(){
 const data={}
 Object.defineProperties(data,{
  setItem:{value:(k,v)=>{data[k]=v}},
  getItem:{value:k=>data[k]},
  removeItem:{value:k=>{delete data[k]}}
 })
 return data
}
test('A different save cannot clear the warning after a restart or in another tab',()=>{
 globalThis.localStorage=storage()
 globalThis.sessionStorage=storage()
 localStorage.setItem('other','keep')
 beginSave('a')
 globalThis.sessionStorage=storage()
 beginSave('b')
 finishSave('b')
 assert.deepEqual(pendingSaves(),['a'])
 beginSave('c')
 acknowledge(['a'])
 assert.deepEqual(pendingSaves(),['c'])
 finishSave('c')
 assert.deepEqual(pendingSaves(),[])
 assert.equal(localStorage.getItem('other'),'keep')
})
test('Limited storage falls back to the tab and recognises a previous interrupted request',()=>{
 globalThis.localStorage={setItem(){throw Error()}}
 globalThis.sessionStorage=storage()
 sessionStorage.setItem('diary-pending','clock')
 beginSave('a')
 assert.deepEqual(pendingSaves(),['a','legacy'])
 acknowledge(pendingSaves())
 assert.deepEqual(pendingSaves(),[])
})
