# Mixes blood/worn.js into the common material: python3 patch.py shader.js
import sys,re
p=sys.argv[1];s=open(p).read()
a=s.index("const CUT_HEAD =");b=s.index("const ROUGH = ")
s=s[:a]+s[b:]
s=re.sub(r"const CUT_ROUGH = .*?;\n","",s,count=1,flags=re.S) if "const CUT_ROUGH = '" not in s else re.sub(r"const CUT_ROUGH = '[^']*';\n","",s)
s=s.replace("(o.cut ? CUT_HEAD : '')","(o.cut ? `\\n${worn.HEAD}\\n` : '')").replace("(o.cut ? CUT : '')","(o.cut ? worn.COLOUR : '')").replace("(o.cut ? CUT_ROUGH : '')","(o.cut ? `\\n${worn.ROUGH}` : '')")
s=s.replace("'#include <lights_physical_fragment>', WET_LIGHT)","'#include <lights_physical_fragment>', (o.cut ? `${worn.BUMP}\\n` : '') + WET_LIGHT)")
i=re.search(r"^import .*$",s,re.M)
line="import * as worn from '../blood/worn.js';\n"
s=(s[:i.start()]+line+s[i.start():]) if i else s.replace("\n\n","\n"+line+"\n",1)
open(p,'w').write(s)
