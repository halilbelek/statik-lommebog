u=open('ui2.html').read()
rd=lambda p: open(p).read().replace("if (typeof module !== 'undefined')","if (false)")
out=u.replace('/*CORE*/',rd('core.js')).replace('/*CORE2*/',rd('core2.js')).replace('/*CORE3*/',rd('core3.js')).replace('/*DATA*/',open('praefab_data.js').read()).replace('/*CORE4*/',rd('core4.js')).replace('/*ROR*/',open('ror_data.js').read()).replace('/*CORE5*/',rd('core5.js')).replace('/*SKITSE*/',open('skitse.js').read()).replace('/*PDF*/',open('pdf.js').read()).replace('/*MODS*/',open('mods.js').read())
import sys
privat = '--privat' in sys.argv
out=out.replace('/*SKABELON*/', open('skabelon_privat.js').read() if privat else '')
open('index_privat.html' if privat else 'index.html','w').write(out)
