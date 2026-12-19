# -*- coding: utf-8 -*-
"""Letra por secciones + silabeo en español con sinalefas.
Cada verso -> lista de sílabas: dict(txt=lo que se muestra, tts=lo que pronuncia la voz, tonica=bool)."""
import re, unicodedata

SECCIONES = [
("Verse 1", """Antes o después,
todos vemos un ángel,
y ahora en Instagram
ya hasta los camellos salen.
José está algo agobiado,
s'ha quedao ya sin datos
y ha puesto en Infojobs
que hasta fabricaba establos."""),
("Verse 2", """Los pastores se pasan
to'l día conectados.
La mula baila un TikTok
con el buey a su lado.
Ya son tiempos modernos,
Melchor pidiendo megas,
Gaspar haciendo selfies
con el Niño y la estrella."""),
("Pre-Chorus", """Y a veces se me olvida
que hay alguien importante:
que nace ya el Mesías
para que todo esto cambie."""),
("Verse 3", """No funcionan las pantallas,
Baltasar pierde la calma,
lleva cinco minutos
sin mirar el Instagram.
Mil fotos familiares
que poco se han mirado:
estamos todos juntos,
pero muy desconectados."""),
("Verse 4", """No sirven los me gusta
si nadie se respeta,
ni compartir abrazos
a través de una tableta.
Pasados dos mil años,
y por lo que comentan,
hasta la Santa Gemma
tiene un canal de recetas.
Mirad la lavandera,
hace vídeos y apuestas,
a ver si tiene likes
publicando con sus prendas."""),
("Chorus", """La Virgen ya se cansa:
¡Apagad ya las pantallas,
que es su cumpleaños
y ya no le mira nadie!
Los Juniors de la parroquia
vienen a felicitarte.
Deja a un lado las pantallas,
que ya llega Navidad.
¡Olvida ya los likes!
WhatsApp y el Instagram,
que los mejores momentos
no tienen que publicarse."""),
("Final Chorus", """La Virgen ya se cansa:
¡Apagad ya las pantallas,
que es su cumpleaños
y ya no le mira nadie!
Los Juniors de la parroquia
te vienen a felicitar.
Deja a un lado las pantallas,
que ya llega Navidad.
Olvida ya los likes,
WhatsApp y el Instagram,
que los mejores momentos
no tienen que publicarse."""),
]
GRITO = {("Chorus", 8)}   # [Shouted] ¡¡Olvida ya los likes!!

# Palabras especiales: sílabas a mostrar, sílabas para la voz, índice de la tónica
ESPECIALES = {
 "instagram": (["Ins","ta","gram"], ["ins","ta","grám"], 2),
 "infojobs":  (["In","fo","jobs"], ["in","fo","yóbs"], 2),
 "tiktok":    (["Tik","Tok"], ["tik","tók"], 1),
 "selfies":   (["sel","fies"], ["sél","fis"], 0),
 "likes":     (["likes"], ["láiks"], 0),
 "juniors":   (["Ju","niors"], ["yú","niors"], 0),
 "whatsapp":  (["What","sApp"], ["gua","sáp"], 1),
 "s'ha":      (["s'ha"], ["sa"], None),
 "to'l":      (["to'l"], ["tol"], None),
 "quedao":    (["que","dao"], ["ke","dáo"], 1),
 "megas":     (["me","gas"], ["mé","gas"], 0),
 "gemma":     (["Gem","ma"], ["yé","ma"], 0),
 "buey":      (["buey"], ["buéi"], 0),
 "muy":       (["muy"], ["mui"], 0),
 "hay":       (["hay"], ["ái"], 0),
}
ATONAS = set("el la los las lo le se me te un una de del a en y o u que con por para sin su sus mi ni si no al es ya hay".split()) - {"no","ya","hay"}

V = "aeiouáéíóúü"
FUERTE = "aeoáéóíú"   # í ú acentuadas hacen hiato
def _base(c): return unicodedata.normalize("NFD", c)[0]

def silabear(pal):
    """Silabeo ortográfico básico del español."""
    p = pal
    low = p.lower()
    # marcar núcleos vocálicos (y final como vocal)
    es_v = [ (c.lower() in V) or (c.lower()=="y" and (i==len(p)-1) and i>0) for i,c in enumerate(p)]
    # 'u' muda en gue gui que qui
    for i in range(1,len(p)-1):
        if low[i]=="u" and low[i-1] in "qg" and low[i+1] in "eéií": es_v[i]=False
    # agrupar núcleos (diptongos/triptongos)
    nucleos=[]; i=0
    while i<len(p):
        if es_v[i]:
            j=i+1
            while j<len(p) and es_v[j]:
                a,b=low[j-1],low[j]
                if (a in FUERTE and b in FUERTE) : break   # hiato
                j+=1
            nucleos.append((i,j)); i=j
        else: i+=1
    if not nucleos: return [p]
    insep={"pl","pr","bl","br","fl","fr","gl","gr","cl","cr","dr","tr","kl","kr","ch","ll","rr","qu","gu"}
    cortes=[]
    for (a,b),(c,d) in zip(nucleos,nucleos[1:]):
        cons=low[b:c]; n=len(cons)
        if n==0: cut=b
        elif n==1: cut=b
        elif n==2: cut=b if cons in insep else b+1
        elif n==3: cut=b+1 if cons[1:] in insep else b+2
        else: cut=b+2
        cortes.append(cut)
    sil=[]; prev=0
    for c in cortes: sil.append(p[prev:c]); prev=c
    sil.append(p[prev:]); return sil

def tonica(sil):
    for k,s in enumerate(sil):
        if any(ch in "áéíóú" for ch in s.lower()): return k
    if len(sil)==1: return 0
    last=sil[-1].lower()
    return len(sil)-2 if last[-1] in "aeiouns" else len(sil)-1

def palabras(verso):
    v=re.sub(r"[¡!¿?.,:;\"“”…]","",verso)
    return [w for w in v.split() if w]

def silabas_verso(verso, sinalefa=True):
    out=[]   # cada sílaba: txt, tts, tonica, wstart(bool), wend
    ws=palabras(verso)
    for wi,w in enumerate(ws):
        k=w.lower()
        if k in ESPECIALES:
            d,t,ton=ESPECIALES[k]
            if ton is None: ton=-1
        else:
            d=silabear(w); t=[s.lower() for s in d]; ton=tonica(d)
            if k in ATONAS: ton=-1
        for j,(sd,st) in enumerate(zip(d,t)):
            out.append(dict(txt=sd,tts=st,tonica=(j==ton),ini=(j==0),fin=(j==len(d)-1)))
    if sinalefa:
        res=[]
        for s in out:
            if res and s["ini"] and res[-1]["fin"]:
                prev=res[-1]; a=prev["tts"][-1]; b=s["tts"].lstrip("h")[:1]
                vocal_fin = a in V or prev["tts"] in ("y",)
                if vocal_fin and b in V:
                    prev["txt"]+="_"+s["txt"]; prev["tts"]+=" "+s["tts"]
                    prev["tonica"]=prev["tonica"] or s["tonica"]; prev["fin"]=s["fin"]; continue
            res.append(dict(s))
        out=res
    return out

def versos():
    L=[]
    for sec,txt in SECCIONES:
        for i,v in enumerate(txt.strip().split("\n")):
            L.append(dict(seccion=sec,n=i,texto=v.strip(),grito=(sec,i) in GRITO,silabas=silabas_verso(v)))
    return L

if __name__=="__main__":
    for k,v in enumerate(versos()):
        s=v["silabas"]
        print(f"{k:2d} {v['seccion'][:8]:8s} {len(s):2d} "+"-".join(("*" if x["tonica"] else "")+x["txt"] for x in s))
