import asc from 'assemblyscript/asc'

export async function compileKernels(){
  let binary
  const result=await asc.main(['tools/kernels.ts','--runtime','stub','--optimize','--noAssert','--outFile','kernels.wasm'],{
    writeFile(name,bytes){if(name==='kernels.wasm')binary=bytes}
  })
  if(result.error||!binary)throw Error(result.stderr.toString()||'Could not compile WebAssembly kernels')
  return Buffer.from(binary)
}
