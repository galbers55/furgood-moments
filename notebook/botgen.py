"""Documented synthetic session logs for the abuse filter. No real user data; no PetFinder.my traffic.
Humans and four bot behaviours are simulated (all times in seconds). Features are what the widget can measure in a browser."""
import numpy as np
BFEATS = ["log_first_gift_s","log_min_gap_ms","gap_cv","moves_per_sec","has_scroll","paste_or_autofill","headless_ua","log_gifts","log_amount_mean","small_gift_share","honeypot"]
KINDS = ["fast_script", "slow_script", "card_testing", "mimic"]
def human(r):
    n = 1 + r.poisson(0.6)
    return dict(first=r.lognormal(np.log(18), .7), gaps=r.lognormal(np.log(9), .8, n-1), mps=r.gamma(3, 1.2), scroll=r.random()<.8,
                paste=r.random()<.03, headless=r.random()<.005, amt=r.choice([1,2,3,5,10], n, p=[.2,.25,.2,.25,.1]), hp=0)
def bot(kind, r):
    if kind == "fast_script":      # fires clicks immediately at near-constant tiny gaps, no pointer
        n = int(r.integers(3, 20)); return dict(first=r.uniform(.2,2), gaps=r.uniform(.05,.4)+r.normal(0,.01,n-1).clip(-.04,.04), mps=0.0, scroll=False,
                paste=r.random()<.3, headless=r.random()<.6, amt=r.choice([1,2],n), hp=int(r.random()<.2))
    if kind == "slow_script":      # waits like a human but never moves the pointer or scrolls
        n = int(r.integers(2, 8)); return dict(first=r.uniform(8,40), gaps=r.uniform(4,20,n-1), mps=r.uniform(0,.05), scroll=False,
                paste=r.random()<.1, headless=r.random()<.4, amt=r.choice([1,2,3],n), hp=int(r.random()<.1))
    if kind == "card_testing":     # many $1 gifts to probe stolen cards, human-like pointer
        n = int(r.integers(5, 25)); return dict(first=r.uniform(3,15), gaps=r.uniform(.8,3,n-1), mps=r.uniform(.3,2), scroll=r.random()<.3,
                paste=r.random()<.5, headless=r.random()<.2, amt=np.ones(n), hp=int(r.random()<.05))
    if kind == "mimic":            # randomised human-like timings and fake pointer: hard case, held out of training
        n = int(r.integers(2, 6)); return dict(first=r.lognormal(np.log(12), .6), gaps=r.lognormal(np.log(6), .7, n-1), mps=r.gamma(2,1.0), scroll=r.random()<.6,
                paste=r.random()<.1, headless=r.random()<.15, amt=r.choice([1,2,3,5],n), hp=int(r.random()<.02))
def bfeats(s):
    g = np.atleast_1d(s["gaps"]).astype(float)*1000; a = np.asarray(s["amt"], float)
    if g.size == 0: g = np.array([60000.])   # a single gift has no gap: treat as a long one
    cv = g.std()/(g.mean()+1e-6) if len(g) > 1 else .5
    return [np.log1p(s["first"]), np.log1p(g.min()), cv, s["mps"], float(s["scroll"]), float(s["paste"]), float(s["headless"]),
            np.log1p(len(a)), np.log1p(a.mean()), float((a<=1).mean()), s["hp"]]
def make(n_h, kinds, n_b, seed):
    r = np.random.default_rng(seed); X, y, k = [], [], []
    for _ in range(n_h): X.append(bfeats(human(r))); y.append(0); k.append("human")
    for kind in kinds:
        for _ in range(n_b): X.append(bfeats(bot(kind, r))); y.append(1); k.append(kind)
    return np.array(X), np.array(y), np.array(k)
