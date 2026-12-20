import {bodyOptions,artOptions,lookDefaults,sceneDefaults} from './appearance.js'
import {fullOptions} from './performance.js'
export const combined=region=>region==='both'||region==='full'

// Label, initial value, minimum, maximum, step, unit
export const regions={breasts:'Breasts',both:'Breasts & Butt',butt:'Butt',full:'Full body'}
export const finishes={ice:'Ice',jade:'Jade',clay:'Terracotta',graphite:'Graphite'}
export const bottoms={none:'No bottoms',briefs:'Briefs',thong:'Thong',shorts:'Shorts',leggings:'Leggings',jeans:'Jeans',skirt:'Skirt',rubber:'Latex shorts',sport:'Running shorts',harness:'Hip harness'}
export const hipShape={
  buttSize:['Butt size',126,60,150,1,'%'],buttWidth:['Width',106,75,125,1,'%'],buttHeight:['Height',.7,-4,4,.1,'cm'],
  buttDepth:['Rear projection',109,60,145,1,'%'],buttRound:['Roundness',106,75,125,1,'%'],buttSag:['Sag',18,0,100,1,'%'],
  buttSpacing:['Spacing',18.2,14,20,.2,'cm'],buttAsym:['Asymmetry',0,-12,12,1,'%'],
  buttUpper:['Upper fullness',79,0,100,1,'%'],buttLower:['Lower fullness',77,0,100,1,'%'],
  crease:['Crease definition',60,0,100,1,'%'],pelvis:['Pelvis width',106,85,115,1,'%'],thigh:['Thigh volume',111,75,125,1,'%']
}
export const hipPhysics={
  layerMotion:['Layer motion',100,0,150,5,'%'],secondary:['Abdomen & legs',100,0,150,5,'%'],
  buttMass:['Base mass',1.4,.5,3,.05,'kg'],buttElastic:['Elasticity',64,0,100,1,'%'],buttViscosity:['Viscosity',41,0,100,1,'%'],
  buttRigidity:['Stiffness',60,0,100,1,'%'],buttDensity:['Density',990,700,1300,10,'kg/m³'],buttStretch:['Extensibility',46,1,100,1,'%'],
  buttCompress:['Compressibility',28,0,100,1,'%'],buttVolume:['Volume preservation',91,0,100,1,'%'],buttDamping:['Damping',23,0,100,1,'%'],
  fat:['Fat fraction',46,0,100,1,'%'],muscle:['Muscle fraction',54,0,100,1,'%'],tone:['Muscle tone',45,0,100,1,'%'],buttSkin:['Skin tension',60,0,100,1,'%']
}
export const ranges={
  ...fullOptions,...bodyOptions,...artOptions,
  ...hipShape,...hipPhysics,tilt:['Pelvic tilt',0,-25,25,1,'°'],hipTurn:['Pelvic rotation',0,-45,45,1,'°'],hipRoll:['Hip roll',0,-20,20,1,'°'],
  bottomSlip:['Bottom slip rate',100,0,250,5,'%'],bottomPull:['Bottom pull distance',4,0,10,.1,'cm'],
  bottomTight:['Bottom tension',48,0,100,1,'%'],bottomFolds:['Bottom folds',50,0,100,1,'%'],bottomSupport:['Bottom support',30,0,100,1,'%'],
  tiltGain:['Tilt sensitivity',100,0,200,1,'%'],shakeGain:['Acceleration sensitivity',100,0,200,1,'%'],
  speed:['Speed',1,.1,2,.05,'×'], amplitude:['Amplitude',100,0,200,1,'%'],
  heelHeight:['Heel height',8,0,15,.5,'cm'],
  freq:['Frequency',1.7,.3,3.5,.05,'Hz'],sway:['Sway',5,0,20,.5,'°'],
  breastSize:['Breast size',100,55,150,1,'%'],
  sag:['Sag',25,0,100,1,'%'],fullness:['Lower fullness',65,0,100,1,'%'],
  mass:['Base mass',.5,.15,1.8,.01,'kg'],elastic:['Elasticity',60,0,100,1,'%'],
  viscosity:['Viscosity',35,0,100,1,'%'],density:['Density',950,700,1300,10,'kg/m³'],
  rigidity:['Stiffness',50,0,100,1,'%'],stretch:['Extensibility',50,1,100,1,'%'],compress:['Compressibility',32,0,100,1,'%'],volume:['Volume preservation',85,0,100,1,'%'],
  size:['Radius',7.5,5.5,9,.1,'cm'],depth:['Projection',118,75,140,1,'%'],roundness:['Vertical scale',100,80,120,1,'%'],
  spacing:['Center spacing',15.6,13,18,.1,'cm'],height:['Vertical position',7,3,10,.1,'cm'],asym:['Asymmetry',2,-12,12,1,'%'],
  gland:['Glandular tissue',40,0,100,1,'%'],ligament:['Ligament stiffness',52,0,100,1,'%'],skin:['Skin stiffness',55,0,100,1,'%'],
  nippleDiameter:['Nipple diameter',10,5,18,1,'mm'],nippleHeight:['Nipple height',4,0,9,.5,'mm'],
  areolaDiameter:['Areola diameter',35,20,65,1,'mm'],
  support:['Support',55,0,100,1,'%'],compression:['Compression',48,0,100,1,'%'],
  taut:['Fabric tension',48,0,100,1,'%'],folds:['Folds',65,0,100,1,'%'],
  slipRate:['Slip rate',100,0,250,5,'%'],
  pull:['Pull distance',4,0,10,.1,'cm'],patchSize:['Pastie size',5.5,3,8,.1,'cm'],
  gravity:['Gravity',9.81,0,20,.01,'m/s²'],drag:['Air resistance',10,0,100,1,'%'],
  ax:['Acceleration X',0,-15,15,.1,'m/s²'],ay:['Acceleration Y',0,-15,15,.1,'m/s²'],az:['Acceleration Z',0,-15,15,.1,'m/s²'],
  radius:['Contact radius',4.5,2,9,.1,'cm'],grip:['Grip strength',75,0,100,1,'%'],friction:['Friction',55,0,100,1,'%'],pressure:['Pressure',65,0,100,1,'%'],curl:['Finger curl',85,0,100,1,'%'],
  handOpacity:['Hand opacity',62,0,100,1,'%'],
  push:['Contact depth',0,-3,3,.1,'cm'],
  grid:['Mesh resolution',6,4,10,2,''],iterations:['Iterations',4,1,10,1,''],hz:['Solver frequency',120,90,240,30,'Hz']
}
export const initial={...lookDefaults,...sceneDefaults,...Object.fromEntries(Object.entries(ranges).map(([k,r])=>[k,r[1]])),region:'breasts',finish:'ice',bottom:'none',bottomTint:'#167973',mode:'heels',cloth:false,garment:'sport',tint:'#246071',pasties:'',patchTint:'#a52151',
  censor:true,nippleTint:'#796e9a',areolaTint:'#978fae'}
export const modes={rest:'Rest',heels:'Walk · heels',walk:'Walk · flat',treadmill:'Treadmill',run:'Run',jump:'Jump',bend:'Bend',gyro:'Gyroscope',squat:'Squats',lunge:'Lunges',circle:'Hip circles',hips:'Hip sway',stairs:'Stairs',sit:'Sit',dance:'Dance',manual:'Manual pelvis'}
export const presets={'Default model':{},'Full body · studio':{region:'full',cloth:true,bottom:'leggings'},
  'Loft · mirror':{region:'full',cloth:true,bottom:'leggings',locationSet:'home',mirror:'left',shadows:'soft',occlusion:40,aperture:35,hairstyle:'bun'},
  'Gym · squats':{region:'full',cloth:true,bottom:'sport',mode:'squat',freq:.45,locationSet:'gym',shadows:'soft',occlusion:30,aperture:20},
  'Full body · treadmill':{region:'full',mode:'treadmill',cloth:true,bottom:'sport',beltSpeed:9},'Heels · full view':{mode:'heels',region:'both',cloth:true,bottom:'leggings'},'Brazilian · walk':{region:'butt'},'Classic · walk':{region:'butt',buttSize:100,buttWidth:100,buttHeight:0,buttDepth:100,buttRound:100,buttSag:24,buttSpacing:17,buttUpper:60,buttLower:65,pelvis:100,thigh:100},'Dual · stairs':{region:'both',mode:'stairs',freq:1.35,cloth:true,bottom:'sport'},'Butt · squats':{region:'butt',mode:'squat',freq:.45,bottom:'leggings'},'Light jog':{mode:'run',freq:2.6,cloth:true},'Unsupported jumps':{mode:'jump',freq:1.25},'Zero gravity':{mode:'rest',gravity:0,drag:1},'Soft tissue':{elastic:26,ligament:26,skin:25,stretch:72,viscosity:22}}
export const sections=[
  ['activity','Motion',['mode','heelHeight','speed','amplitude','beltSpeed','incline','freq','sway']],
  ['body','Butt geometry',Object.keys(hipShape)],
  ['body','Character',['stature','bodyWeight','leanMass','bodyFat','breadth','shoulders','waist','reach','posture','breath']],
  ['body','Face & hair',['skinColor','faceWidth','jaw','eyeColor','hairstyle','hairColor','hairMotion']],
  ['box','Scene & camera',['locationSet','mirror','shadows','occlusion','aperture','focusDepth']],
  ['earth','Studio lighting',['keyLight','azimuth','fillLight','warmth','scattering','contactShade']],
  ['layers','Butt tissue',Object.keys(hipPhysics)],
  ['move','Pelvis',['tilt','hipTurn','hipRoll']],
  ['layers','Tissue properties',['mass','elastic','viscosity','density','rigidity','stretch','compress','volume']],
  ['body','Geometry',['size','depth','roundness','spacing','height','asym']],
  ['dna','Anatomy',['censor','nippleDiameter','nippleHeight','areolaDiameter','nippleTint','areolaTint','gland','ligament','skin']],
  ['shirt','Clothing',['garment','tint','pasties','patchSize','taut','folds','slipRate','pull','support','compression']],
  ['shirt','Lower clothing',['bottom','bottomTint','bottomTight','bottomFolds','bottomSupport','bottomSlip','bottomPull']],
  ['earth','Environment',['gravity','drag','ax','ay','az']],
  ['hand','Contact',['curl','pressure','grip','handOpacity','push','friction','radius']],
  ['cpu','Simulation',['finish','grid','iterations','hz']]
]
