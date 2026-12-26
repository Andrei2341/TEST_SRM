/* Ключи localStorage и обёртки чтения/записи */
const L=(k,d)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}};
const Sv=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
