// Compare joint trajectories at matched cadence. See MOTION.md for sources.
// Reference files stay outside the build and the working tree.
import {readFileSync} from 'node:fs'
import {measure} from './measure-hips.mjs'

const trials=[
  // First/last frame, frames per cycle, sample rate. The walk ends
  // before the next right strike. Use twice the inter-foot interval.
  ['walk',12,72,76,60],
  ['run',24,65,42,60],
  ['squat',163,307,145,100]
]
const files=process.argv.slice(2),charts=[]
const svg=files.at(-1)==='--svg'
if(svg)files.pop()
if(files.length!==3)throw Error('Expected walk.mot run.mot squat.mot (see MOTION.md)')
for(const [i,[mode,start,end,period,hz]] of trials.entries()){
  const file=readFileSync(files[i],'utf8')
  const [header,...lines]=file.split('endheader')[1].trim().split(/\r?\n/)
  const column=header.split(/\s+/).indexOf('knee_angle_r')
  const ref=lines.slice(start,end+1).map(line=>Math.abs(Number(line.trim().split(/\s+/)[column])))
  if(ref.length!==end-start+1||!ref.every(Number.isFinite))throw Error('Missing reference knee angles')
  const freq=hz*(mode==='squat'?1:2)/period
  const offset=mode==='walk' ? .36 : mode==='run' ? .34 : 0
  let samples
  measure(mode,{freq},rows=>{samples=rows})
  // Wrap the steady-state cycle and interpolate to the recording times.
  const wrapped=samples.map(row=>({...row,t:row.t%1})).sort((a,b)=>a.t-b.t)
  const track=[{...wrapped.at(-1),t:wrapped.at(-1).t-1},...wrapped,{...wrapped[0],t:1+wrapped[0].t}]
  const predicted=ref.map((_,j)=>{
    const t=(j/period+offset)%1
    const n=track.findIndex(row=>row.t>=t)
    const a=track[n-1],b=track[n]
    return a.kneeFlex+(b.kneeFlex-a.kneeFlex)*(t-a.t)/(b.t-a.t)
  })
  const mae=ref.reduce((sum,x,j)=>sum+Math.abs(x-predicted[j]),0)/ref.length
  if(svg)charts.push(panel(i,ref,predicted,period,mae))
  else console.log(mode,ref.length,'frames, knee MAE',mae.toFixed(2),'degrees')
}

function panel(i,ref,predicted,period,mae){
  const title=['Walk','Run','Squat'][i]
  const points=data=>data.map((v,j)=>[(j*260/period).toFixed(1),(180-1.5*v).toFixed(1)].join(',')).join(' ')
  return `<g transform="translate(${65+i*340} 118)">
  <text y="-24" fill="#f2f6ff" font-size="19" font-weight="bold">${title}</text>
  <text x="260" y="-24" text-anchor="end">${mae.toFixed(2)}° mean error</text>
  ${[0,40,80,120].map(v=>`<path d="M0 ${180-1.5*v}h260" stroke="#314453"/>
  <text x="-9" y="${185-1.5*v}" text-anchor="end">${v}°</text>`).join('\n  ')}
  ${[0,25,50,75,100].map(v=>`<text x="${v*2.6}" y="205" text-anchor="middle">${v}%</text>`).join('\n  ')}
  <g fill="none" stroke-linejoin="round" stroke-width="3">
    <polyline stroke="#51e0c0" points="${points(predicted)}"/>
    <polyline stroke="#ffb56b" stroke-dasharray="6 3" points="${points(ref)}"/>
  </g>
</g>`
}
if(svg)console.log(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1040 386" width="1040" height="386">
<title>Knee flexion through one cycle</title>
<desc>Recorded joint angles and JiggleLab at matched cadence. The walking trial covers only the first 79 percent of a stride.</desc>
<rect width="1040" height="386" fill="#101b25"/>
<g font-family="DejaVu Sans, sans-serif" font-size="13" fill="#b5cbd7">
<text x="30" y="44" font-size="23" font-weight="bold" fill="#f2f6ff">Knee flexion through one cycle</text>
<path d="M620 38h34" stroke="#ffb56b" stroke-width="3" stroke-dasharray="6 3"/>
<text x="664" y="43">OpenSim / OpenCap</text>
<path d="M846 38h34" stroke="#51e0c0" stroke-width="3"/>
<text x="890" y="43">JiggleLab</text>
${charts.join('\n')}
<text x="30" y="362">Matched cadence · Walking data ends at 79% of the estimated stride. Running and squat traces cover a full cycle.</text>
</g>
</svg>`)
