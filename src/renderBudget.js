// Frame time controls only raster resolution. Keep all physics substeps and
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
  return mode==='fine'?1.2:mode==='eco'?.72:automatic
}
export function pixelRatio(w,h,dpr,mobile,scale){
  const limit=(mobile?1.2e6:2.3e6)*scale*scale
  return Math.min(Math.min(dpr,mobile?1.5:1.65)*scale,Math.sqrt(limit/(w*h)))
}
