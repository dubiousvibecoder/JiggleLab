"""Centred 3D phase comparison. Uses NumPy, SciPy and the local walking trial."""
from pathlib import Path
import json
import subprocess
import numpy as np
from walk import walk

# Approximate readings in mm, Mills et al. (2025), Fig. 3a, dashed lines.
# 5% intervals. Legend hides part of ML. No extrapolation through the gap.
def running():
    x = [116,117,117,113,105,95,90,95,101,103,101,97,93,90,92,96,104,113,None,None,116]
    y = [-183,-180,-180,-188,-205,-220,-223,-219,-214,-205,-191,-178,-170,-174,-191,-212,-222,-219,-210,-203,-200]
    z = [119,121,126,133,138,140,140,141,140,138,138,140,140,138,136,134,128,124,121,119,119]
    return np.stack([np.interp(np.arange(100), np.arange(0,101,5), np.array(a,float))
                     for a in [x,y,z]],axis=1)

def align(sim, ref):
    # An unknown time origin allows just one circular shift for the entire stride.
    # Centre only on the observed portion. No independent axis or scale fitting.
    def shifted(i):
        trial = np.roll(sim, i, axis=0)
        return trial - np.nanmean(np.where(np.isfinite(ref), trial, np.nan), axis=0)
    phase = min(range(-50,50), key=lambda i: np.nanmean((shifted(i)-ref)**2))
    best = shifted(phase)
    error = (best-ref)**2
    rms = np.sqrt(np.nanmean(error,axis=0))
    spatial = np.sqrt(np.mean(np.sum(error[np.isfinite(ref).all(axis=1)],axis=1)))
    print('phase',phase,'rms',rms.round(2),'3d',round(spatial,2),'span',np.ptp(best,axis=0).round(1))
    return dict(phase=phase, path=best.round(2).tolist(), rms=rms.round(2).tolist(), spatial=round(spatial,2))

def compare():
    freq, walking = walk()
    current = json.loads(subprocess.check_output(['node','tools/trace.mjs',str(freq)]))
    old = json.loads(Path('tools/baseline.json').read_text())
    data = {}
    for mode, ref, axes in [('run',running(),slice(0,3)), ('walk',walking,slice(3,6))]:
        ref -= np.nanmean(ref,axis=0)
        print(mode,'ref span',np.nanmax(ref,axis=0)-np.nanmin(ref,axis=0))
        before = align(np.array(old[mode])[:,axes],ref)
        after = align(np.array(current[mode])[:,axes],ref)
        data[mode] = dict(ref=ref.round(2).tolist(),before=before,after=after)
    return data

if __name__ == '__main__':
    template = Path('tools/report.html').read_text(encoding='utf-8')
    curves = json.dumps(compare(),separators=(',', ':')).replace('NaN','null')
    Path('Trajectories.html').write_text(template.replace('__DATA__',curves),encoding='utf-8')
