// Frame time controls visual detail. Keep all physics substeps and
// all pose samples even when playing back at 0.05x.
export function renderBudget(mobile) {
  const target=mobile?30:60
  let scale=1,good=0
  return {
    target,
    reset(){scale=1;good=0},
    sample(fps){
      if(fps<target*.90){
        scale=Math.max(.65,scale-(fps<target*.72?.16:.08))
        good=0
      }else if(fps>=target*.97){
        // Avoid oscillating between resolutions on a vsync-limited display.
        if(++good>=4){scale=Math.min(1,scale+.06);good=0}
      }else good=0
      return scale
    }
  }
}
export function pixelScale(mode,automatic){
  return mode==='fine'?1.2:mode==='eco'?Math.min(.72,automatic):automatic
}
export function pixelRatio(w,h,dpr,mobile,scale){
  const limit=(mobile?1.2e6:2.3e6)*scale*scale
  return Math.min(Math.min(dpr,mobile?1.5:1.65)*scale,Math.sqrt(limit/(w*h)))
}

// Avoid changing garment topology under a grip or an existing recording.
// Hysteresis keeps the active surface stable around the zoom threshold.
export function compactSurface(mode,region,distance,scale,current=false){
  if(mode==='fine')return false
  if(mode==='eco')return true
  if(region==='full'||region==='both')return distance>(current?.56:.68)
  if(region==='butt')return distance>(current?.72:.86)
  return distance>(current?1.25:1.45)||scale<=(current?.93:.8)
}

// One non-blocking GPU sample at a time. Unsupported contexts still report
// CPU frame work. A disjoint event invalidates any outstanding timer.
export function gpuTimer(gl){
  let ext,pending,last=-Infinity,value=null
  function reset(){
    ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    pending=null;value=null;last=-Infinity
  }
  reset()
  gl.canvas.addEventListener('webglcontextrestored',reset)
  return {
    begin(now){
      if(!ext||gl.isContextLost())return false
      if(now-last<350)return false
      if(pending){
        const ready=gl.getQueryParameter(pending,gl.QUERY_RESULT_AVAILABLE)
        const invalid=gl.getParameter(ext.GPU_DISJOINT_EXT)
        if(!ready&&!invalid){last=now;return false}
        value=invalid?null:gl.getQueryParameter(pending,gl.QUERY_RESULT)/1e6
        gl.deleteQuery(pending)
        pending=null
      }
      last=now
      pending=gl.createQuery()
      if(!pending)return false
      gl.beginQuery(ext.TIME_ELAPSED_EXT,pending)
      return true
    },
    end(){gl.endQuery(ext.TIME_ELAPSED_EXT)},
    get ms(){return value}
  }
}
