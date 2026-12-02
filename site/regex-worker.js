self.onmessage=({data:{pattern,flags,rows}})=>{
  try{
    if(pattern.length>220 || !/^[imsu]*$/.test(flags)) throw Error("Use up to 220 characters and only i, m, s or u flags.");
    const re=new RegExp(pattern,flags);
    self.postMessage({ids:rows.filter(([,v])=>re.test(v)).map(([id])=>id)});
  }catch(error){self.postMessage({error:error.message});}
};
