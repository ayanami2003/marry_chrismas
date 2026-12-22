"""Rebuild the compact model from the original MediaPipe task.

Python dependencies: numpy, tflite, flatbuffers. The brotli executable is
used for the optional Brotli resources. Run from the repository root.
"""
import subprocess
from pathlib import Path
from zipfile import ZipFile
import numpy as np, tflite, gzip,struct,zlib
src=Path("lib/hands.task")
original=src.read_bytes()
raw=bytearray(original)
tables=[]
with ZipFile(src) as z:
 for info in z.infolist():
  payload=z.read(info)
  offset=original.index(payload)
  m=tflite.Model.GetRootAs(payload,0)
  graph=m.Subgraphs(0)
  visited=set()
  for j in range(graph.TensorsLength()):
   t=graph.Tensors(j)
   if t.Type()!=1 or t.Buffer() in visited:continue
   visited.add(t.Buffer())
   buf=m.Buffers(t.Buffer())
   size=buf.DataLength()
   if size<4096:continue
   begin=offset+buf._tab.Vector(buf._tab.Offset(4))
   values=np.frombuffer(original,dtype='<f2',count=size//2,offset=begin).astype(np.float64)
   v,ind,count=np.unique(values,return_inverse=True,return_counts=True)
   if len(v)<256:continue
   # Weighted scalar quantization. Use more entries near zero and retain outliers.
   extent=max(abs(v[0]),v[-1])
   a=np.linspace(-1,1,256)
   c=np.sign(a)*np.abs(a)**2.15*extent
   for i in range(22):
    codes=np.searchsorted((c[:-1]+c[1:])*.5,v)
    weight=np.bincount(codes,weights=count,minlength=256)
    sums=np.bincount(codes,weights=v*count,minlength=256)
    c[weight>0]=sums[weight>0]/weight[weight>0]
   c[np.abs(c).argmin()]=0
   lut=c.astype('<f2')
   codes=np.searchsorted((c[:-1]+c[1:])*.5,v)[ind].astype('uint8')
   raw[begin:begin+size]=lut[codes].tobytes()
   tables.append((begin,codes.tobytes(),lut.tobytes()))
  crc=zlib.crc32(raw[offset:offset+len(payload)])
  struct.pack_into('<I',raw,info.header_offset+14,crc)
  idx=original.index(struct.pack('<I',info.CRC),z.start_dir)
  struct.pack_into('<I',raw,idx,crc)
from io import BytesIO
with ZipFile(BytesIO(raw)) as z:assert z.testzip() is None
for begin,codes,lut in tables:
 raw[begin:begin+2*len(codes)]=codes+bytes(len(codes))
 raw.extend(struct.pack('<II',begin,len(codes))+lut)
compressed=gzip.compress(raw,9,mtime=0)
Path('lib/hand8.gzbin').write_bytes(compressed)
for name,data in [('hand8',raw),('vision',Path('lib/wasm/vision_wasm_internal.wasm').read_bytes())]:
 result=subprocess.run(['brotli','-q','11','-c'],input=bytes(data),stdout=subprocess.PIPE,check=True)
 Path('lib',name+'.brbin').write_bytes(result.stdout)
 print(name,len(result.stdout))
print('Verify asset sizes in detector.js before publishing:',len(tables),len(raw),len(compressed))
