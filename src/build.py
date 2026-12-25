import re
s=open('src.html',encoding='utf8').read()
b='node_modules/pdfjs-dist/build/'
esc=lambda t:t.replace('</script','<\\/script')
h=s.replace('/*PDFJS*/',esc(open(b+'pdf.min.js',encoding='utf8').read())).replace('/*PDFW*/',esc(open(b+'pdf.worker.min.js',encoding='utf8').read()))
open('index.html','w',encoding='utf8').write(h);open('Aduana-FileSync.html','w',encoding='utf8').write(h)
m1=s[s.index('// Sigraweb > Configurações'):s.index('/* ============ Leitura dos arquivos')]
le=s[s.index('let fila=Promise.resolve();'):s.index('/* ============ Estado')].replace('await pdfjsLib.getDocument','await (await pdf()).getDocument')
rx=s[s.index('// no texto exige'):s.index('const refOk=')]
r=open('robo.src.js',encoding='utf8').read().replace('/*MOTOR1*/',m1+rx).replace('/*LEITURA*/',le)
open('aduana-filesync.user.js','w',encoding='utf8').write(r);print(len(h),len(r))
