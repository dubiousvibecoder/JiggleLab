import * as T from 'three'
export function poseHandles(root,ground,pick,camera){
  const handles=[]
  for(const side of ['right','left']){
    for(const foot of [false,true]){
      const material=new T.MeshBasicMaterial({color:foot?0xf6bd75:0x65ffe1,transparent:true,opacity:.92,depthTest:false})
      const dot=new T.Mesh(new T.SphereGeometry(2.65,16,12),material)
      dot.renderOrder=10
      dot.visible=false
      const frame=foot?ground:root
      frame.add(dot)
      handles.push({dot,side,foot,frame})
    }
  }
  function update(arms,rig,q){
    for(const {side,dot,foot} of handles){
      dot.visible=!!(q&&arms&&q.editing)
      if(!dot.visible)continue
      const i=+(side==='left')
      if(foot)dot.position.setFromMatrixPosition(rig.legs[i].footMatrix)
      else dot.position.copy(arms[i].wrist)
    }
  }
  function bind(canvas,edit){
    let drag
    canvas.addEventListener('pointerdown',e=>{
      const rect=canvas.getBoundingClientRect()
      const x=e.clientX-rect.left,y=e.clientY-rect.top
      const h=handles.filter(h=>h.dot.visible).map(h=>{
        const point=h.dot.getWorldPosition(new T.Vector3()).project(camera)
        const d=Math.hypot((point.x+1)*rect.width/2-x,(1-point.y)*rect.height/2-y)
        return {...h,d}
      }).sort((a,b)=>a.d-b.d)[0]
      if(!h||h.d>17)return
      drag={...h,id:e.pointerId,plane:new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new T.Vector3()),h.dot.getWorldPosition(new T.Vector3()))}
      canvas.setPointerCapture(e.pointerId)
      e.stopImmediatePropagation()
    },true)
    canvas.addEventListener('pointermove',e=>{
      if(!drag||e.pointerId!==drag.id)return
      e.stopImmediatePropagation()
      const hit=pick(e).ray.intersectPlane(drag.plane,new T.Vector3())
      if(hit)edit(drag.side,drag.foot,drag.frame.worldToLocal(hit))
    },true)
    for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
      if(e.pointerId!==drag?.id)return
      drag=null;e.stopImmediatePropagation()
    },true)
  }
  return {update,bind}
}
