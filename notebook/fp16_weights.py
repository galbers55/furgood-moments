"""Store large float32 weights as float16 and cast back at load. Halves the download with no visible change in scores.
Checked on 400 photos: Spearman 0.99998 vs the float32 model, mean abs diff 0.018 points.
(Dynamic int8 quantization was tried first and rejected: Spearman 0.67 vs float32.)
usage: python fp16_weights.py in.onnx out.onnx"""
import sys, numpy as np, onnx
from onnx import numpy_helper, TensorProto, helper
m = onnx.load(sys.argv[1]); g = m.graph; init, casts = [], []
for i, t in enumerate(g.initializer):
    if t.data_type == TensorProto.FLOAT and np.prod(t.dims) >= 256:
        init.append(numpy_helper.from_array(numpy_helper.to_array(t).astype(np.float16), t.name + "__fp16"))
        casts.append(helper.make_node("Cast", [t.name + "__fp16"], [t.name], to=TensorProto.FLOAT, name=f"cast_{i}"))
    else: init.append(t)
nodes = list(g.node); del g.initializer[:]; g.initializer.extend(init); del g.node[:]; g.node.extend(casts + nodes)
onnx.save(m, sys.argv[2])
