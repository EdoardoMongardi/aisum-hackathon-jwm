// Hermetic component tests: hooks and DOM boundaries are fakes, never production modules.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
export {assert};

export function fixture() {
  let cells = [], cursor = 0, effects = [], generation = 0;   // generation: one per mount
  const same = (a,b) => a && b && a.length === b.length && a.every((v,i)=>v===b[i]);
  const ui = {
    html: (strings,...values) => ({strings:[...strings],values}),
    useState: initial => {
      const i=cursor++, born=generation;
      if (!(i in cells)) cells[i]=typeof initial==='function'?initial():initial;
      // After reset() the old page is gone: its setters do nothing, as in Preact.
      return [cells[i], value=>{if(born!==generation)return;cells[i]=typeof value==='function'?value(cells[i]):value;}];
    },
    useRef: initial => ui.useState(()=>({current:initial}))[0],
    useCallback: fn=>fn,
    useMemo: fn=>fn(),
    useEffect: (fn,deps) => {
      const i=cursor++;
      if (!same(cells[i]?.deps,deps)) {
        const previous=cells[i]; cells[i]={deps};
        effects.push(()=>{previous?.cleanup?.(); cells[i].cleanup=fn();});
      }
    },
  };
  const canvases=[], outputs=[], text=[], downloads=[], events=[];
  const ctx = new Proxy({
    measureText: value=>({width:Array.from(String(value)).length*10}),
    fillText: value=>text.push(value),
    createLinearGradient: ()=>({addColorStop(){}}),
    createRadialGradient: ()=>({addColorStop(){}}),
  }, {get:(target,key)=>target[key] || (()=>{})});
  const document = {
    fonts:{load:async()=>[]},
    body:{appendChild(){}},
    createElement: kind=> {
      if(kind!=='canvas') return {style:{},setAttribute(){},select(){},remove(){},click(){downloads.push(kind);}};
      const canvas={width:0,height:0,getContext:()=>ctx,toBlob(callback,type){
        outputs.push([canvas.width,canvas.height]); callback(new Blob(['fixture'],{type}));
      }};
      canvases.push(canvas); return canvas;
    },
  };
  class LocalURL extends URL {
    static createObjectURL(){return 'blob:local-preview';}
    static revokeObjectURL(){}
  }
  class Image {
    naturalWidth=900; naturalHeight=1200;
    async decode(){}
  }
  const navigator={sendBeacon:(_url,body)=>{events.push(body);return true;}};
  const sandbox={console,URL:LocalURL,Blob,File,Image,document,navigator,
    location:{origin:'https://corgift.test',host:'corgift.test'},
    window:{},setTimeout,clearTimeout,fetch(){throw new Error('Network prohibited');}};
  const context=vm.createContext(sandbox), cache=new Map(), linking=new Map(), late=new Map();
  function synthetic(key,values) {
    if(cache.has(key)) return cache.get(key);
    const module=new vm.SyntheticModule(Object.keys(values),function(){
      for(const [name,value] of Object.entries(values)) this.setExport(name,value);
    },{context,identifier:key});
    cache.set(key,module); return module;
  }
  // One module per file, made once. Node links the imports itself (with the same linker), so
  // two modules importing the same file never race to link it twice.
  function source(absolute) {
    if(!cache.has(absolute)) cache.set(absolute,readFile(absolute,'utf8')
      .then(text=>new vm.SourceTextModule(text,{context,identifier:absolute,
        // import() inside a page (the QR code library loads late): the real file, linked and run
        // once, however many pictures ask at the same time. A test's overrides don't reach it.
        importModuleDynamically:(specifier,parent)=>{
          const file=path.resolve(path.dirname(parent.identifier),specifier);
          if(!late.has(file)) late.set(file,load(file).then(async module=>{
            if(module.status==='linked')await module.evaluate();
            return module;
          }));
          return late.get(file);
        }})));
    return cache.get(absolute);
  }
  async function load(filename, overrides={}) {
    const module=await source(path.resolve(filename));
    if(module.status==='unlinked'&&!linking.has(module)) linking.set(module,module.link(async(specifier,parent)=>{
      if(specifier==='../ui.js') return synthetic('ui',ui);
      if(overrides[specifier]) return synthetic(specifier,overrides[specifier]);
      return source(path.resolve(path.dirname(parent.identifier),specifier));
    }));
    if(linking.has(module)) await linking.get(module);
    return module;
  }
  return {ui,sandbox,canvases,outputs,text,downloads,events,ctx,
    render(fn,props){cursor=0;return fn(props);},
    reset(){for(const cell of cells)cell?.cleanup?.();cells=[];cursor=0;effects=[];generation++;},
    flush(){const jobs=effects;effects=[];jobs.forEach(fn=>fn());},
    async module(filename,overrides){const mod=await load(filename,overrides);await mod.evaluate();return mod.namespace;},
  };
}

export function handlers(node,event='onClick') {
  if(!node||typeof node!=='object') return [];
  if(Array.isArray(node))return node.flatMap(value=>handlers(value,event));
  const result=[];
  for(let i=0;i<(node.values||[]).length;i++) {
    if(node.strings[i].trimEnd().endsWith(event+'=')) result.push(node.values[i]);
    result.push(...handlers(node.values[i],event));
  }
  return result;
}
export function content(node) {
  if(node==null||typeof node==='function')return '';
  if(Array.isArray(node))return node.map(content).join('');
  if(typeof node!=='object')return String(node);
  return (node.strings||[]).join('')+(node.values||[]).map(content).join('');
}
