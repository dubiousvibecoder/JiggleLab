"""Optional analysis of the DynaBreastLite landmark file. Run from project root."""
import numpy as np
from scipy.signal import butter, sosfiltfilt, find_peaks

def unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)

def walk():
    raw = np.load('.research/vicon_arr.npy')
    points = sosfiltfilt(butter(4, 8, fs=100, output='sos'), raw, axis=0)
    lower = (points[:, 26] + points[:, 25]) / 2
    up = unit(points[:, 27] - lower)
    front = unit(np.cross(points[:, 26] - points[:, 25], up))
    left = np.cross(up, front)
    frame = np.stack([left, up, front], axis=2)
    local = (points - lower[:, None, :]) @ frame
    peaks = find_peaks(points[:, 27, 2], distance=32, prominence=20)[0][::2]
    steps = []
    for a, b in zip(peaks, peaks[1:]):
        assert 86 < b-a < 103
        steps.append(np.stack([np.interp(np.linspace(a, b, 100, endpoint=False),
                               np.arange(len(points)), col) for col in local[:,28].T], axis=1))
    return 200 / np.mean(np.diff(peaks)), np.mean(steps, axis=0)

if __name__ == '__main__':
    rate, path = walk()
    print(rate, np.ptp(path, axis=0))
    np.savetxt('.research/walk.txt', path)
