// Label, initial value, minimum, maximum, step, unit
export const ranges={
  tiltGain:['Tilt sensitivity',100,0,200,1,'%'],shakeGain:['Acceleration sensitivity',100,0,200,1,'%'],
  speed:['Speed',1,.1,2,.05,'×'], amplitude:['Amplitude',100,0,200,1,'%'],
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
export const initial={...Object.fromEntries(Object.entries(ranges).map(([k,r])=>[k,r[1]])),mode:'walk',cloth:false,garment:'sport',tint:'#246071',pasties:'',patchTint:'#a52151',
  censor:true,nippleTint:'#796e9a',areolaTint:'#978fae'}
export const modes={rest:'Rest',walk:'Walk',run:'Run',jump:'Jump',bend:'Bend',gyro:'Gyroscope'}
export const presets={'Default model':{},'Light jog':{mode:'run',freq:2.6,cloth:true},'Unsupported jumps':{mode:'jump',freq:1.25},'Zero gravity':{mode:'rest',gravity:0,drag:1},'Soft tissue':{elastic:26,ligament:26,skin:25,stretch:72,viscosity:22}}
export const sections=[
  ['activity','Motion',['mode','speed','amplitude','freq','sway']],
  ['layers','Tissue properties',['mass','elastic','viscosity','density','rigidity','stretch','compress','volume']],
  ['body','Geometry',['size','depth','roundness','spacing','height','asym']],
  ['dna','Anatomy',['censor','nippleDiameter','nippleHeight','areolaDiameter','nippleTint','areolaTint','gland','ligament','skin']],
  ['shirt','Clothing',['garment','tint','pasties','patchSize','taut','folds','slipRate','pull','support','compression']],
  ['earth','Environment',['gravity','drag','ax','ay','az']],
  ['hand','Contact',['curl','pressure','grip','handOpacity','push','friction','radius']],
  ['cpu','Simulation',['grid','iterations','hz']]
]
