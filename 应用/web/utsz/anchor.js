export function anchorWorld(scene,city,park,planting,avenue,life){
 const fixed=new Set(city.buildings)
 fixed.add(city.floor);fixed.add(park?.group);fixed.add(planting?.group);fixed.add(avenue?.root)
 for(const root of scene.children)if(root.isLOD||root.name==='实体轮廓'||root.name.startsWith('校内步行网'))fixed.add(root)
 const moving=new Set(scene.children.filter(m=>!fixed.has(m)))
 scene.updateMatrixWorld(true)
 scene.matrixWorldAutoUpdate=false
 scene.addEventListener('childadded',e=>moving.add(e.child))
 scene.addEventListener('childremoved',e=>moving.delete(e.child))
 const prior=scene.onBeforeRender
 scene.onBeforeRender=function(){
   for(const root of moving){
     if(root===life?.group){
       for(const member of root.children)if(member.visible)member.updateMatrixWorld()
     }else root.updateMatrixWorld()
   }
   prior.apply(this,arguments)
 }
}
