"""Bind pose (arms hanging, feet under the hips) by linear skinning on the reduced skeleton. Every bone's rest frame is world aligned."""
import numpy as np, mh
def rot_between(a, b):
    a, b = np.array(a, float), np.array(b, float); a /= np.linalg.norm(a); b /= np.linalg.norm(b); v = np.cross(a, b); c = a @ b
    if c < -.9999: return np.diag([1., -1, -1])
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def axis(ax, deg):
    a = np.array(ax, float); a /= np.linalg.norm(a); t = np.radians(deg); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
def fk(J, R):
    """J: name->(parent, head), R: name->world rotation (absent = parent's)."""
    W, P = {}, {}
    for n, (p, h) in J.items():
        if p is None: W[n] = R.get(n, np.eye(3)); P[n] = h.copy(); continue
        P[n] = P[p] + W[p] @ (h - J[p][1]); W[n] = R[n] if n in R else W[p]
    return W, P
def skin(v, J, W, P, w):
    out = np.zeros_like(v)
    for i, n in enumerate(mh.BONES):
        k = w[:, i:i + 1]
        if k.any(): out += k * ((v - J[n][1]) @ W[n].T + P[n])
    return out
def bind_rots(J, u=1.0, arm=(.25, -1, -.02), fore=(.06, -1, .2), hand=(-.03, -1, .16), gap=.098):
    """u 0..1 from MakeHuman's rest pose to our bind pose"""
    R = {}
    for s, x in (('L', 1), ('R', -1)):
        d = lambda a, b: J[b + s][1] - J[a + s][1]
        m = lambda t: np.array([t[0] * x, t[1], t[2]])
        def go(a, b, t):
            f = d(a, b); f = f / np.linalg.norm(f); t = m(t) / np.linalg.norm(t); k = f * (1 - u) + t * u; return rot_between(f, k)
        R['arm' + s] = go('arm', 'fore', arm); R['fore' + s] = go('fore', 'hand', fore); R['twist' + s] = R['fore' + s]
        f = J['fina' + s][1] - J['hand' + s][1]; t = m(hand) / np.linalg.norm(hand); f = f / np.linalg.norm(f); R['hand' + s] = rot_between(f, f * (1 - u) + t * u)
        # turn the palms to the thighs
        R['hand' + s] = axis([0, 1, 0], -x * 38 * u) @ R['hand' + s]; R['twist' + s] = axis([0, 1, 0], -x * 22 * u) @ R['twist' + s]
        lg = d('thigh', 'foot'); L = np.linalg.norm(lg); t = np.array([x * gap - J['thigh' + s][1][0], lg[1], lg[2] - .0]); R['thigh' + s] = rot_between(lg, lg * (1 - u) + t * u); R['shin' + s] = R['thigh' + s]
        R['foot' + s] = axis([0, 1, 0], -x * 4 * u)
    return R
def to_bind(v, J, w, u=1.0, **k):
    W, P = fk(J, bind_rots(J, u, **k)); o = skin(v, J, W, P, w); return o, {n: (J[n][0], P[n]) for n in J}
