# Roteiro das falas novas (Fish Audio, voz Epic Game Announcer). chave -> texto
import json, re
from collections import OrderedDict as O
ANN = O([
 ('round_1','Round um!'),('round_2','Round dois!'),('round_3','Round três!'),('final_round','Round final!'),
 ('fight','Lutem!'),('combo','Combo!'),('time','Tempo esgotado!'),('you_win','Você venceu!'),('you_lose','Você perdeu!'),
 ('tie','Empate!'),('ko','Nocaute!'),('perfect','Perfeito!'),('versus','Versus!'),('couple_fight','Briga de casal!'),
 ('name_carlos','Carlos!'),('name_franciely','Franciely!'),('name_pedro','Pedro!'),('name_paula','Paula!'),('name_juraci','Vó Juraci!'),
 ('name_daniel','Daniel!'),('name_tainara','Tainara!'),('name_gabi','Gabi!'),('name_davi','Davi!'),
])
COM = O([
 ('combo_1','Que sequência!'),('combo_2','Combo de respeito!'),('combo_3','Não para, não para!'),('combo_4','Isso é combo de almoço de domingo!'),
 ('throw_1','Que arremesso!'),('throw_2','Foi parar na casa do vizinho!'),('throw_3','Arremessou igual saco de batata!'),
 ('backthrow_1','Por cima! Que isso, minha gente!'),('backthrow_2','Jogou pro outro lado da mesa!'),
 ('gag_1','Golpe de família!'),('gag_2','Isso é covardia, e eu adorei!'),('gag_3','Essa doeu até em mim!'),('gag_4','Olha o que tá voando!'),
 ('super_1','Lá vem o especial!'),('super_2','Segura que lá vem!'),('super_3','Agora o bicho pegou!'),
 ('counter_1','Contra-ataque!'),('counter_2','Leu o golpe!'),
 ('low_1','Tá por um fio!'),('low_2','Chamem a mãe!'),('low_3','Alguém segura essa família!'),
 ('down_1','Essa foi feia!'),('down_2','Levanta, que o almoço esfria!'),
 ('ko_1','Acabou! Foi pro chão!'),('ko_2','Nocaute de domingo!'),
 ('perfect_1','Nem encostou!'),('first_1','Primeiro tapa da tarde!'),
 ('time_1','O tempo tá acabando!'),('idle_1','Vão lutar ou vão fofocar?'),('block_1','Defesa de muralha!'),
])
TUT = O([
 ('intro','Bem-vindo ao tutorial! O Carlos vai treinar com a Vó Juraci.'),
 ('walk','Primeiro, ande pra frente e pra trás.'),('jump','Agora pule. Segure uma direção pra pular pro lado.'),
 ('crouch','Segure pra baixo pra agachar.'),('guard','Segure pra trás pra se defender.'),
 ('light','Acerte a Vó com o golpe leve. É rápido!'),('heavy','Agora o golpe forte. Mais lento, mas empurra longe.'),
 ('low','Agachado, solte o golpe leve. É um golpe baixo.'),('chain','Faça o combo: leve, leve, forte!'),
 ('grab','Chegue bem perto e agarre. Não dá pra defender!'),('special','Barra cheia? Solta o especial!'),
 ('counter','A Vó vai atacar. Acerte bem no começo do golpe dela!'),
 ('done','Tutorial concluído! Agora sim, você tá pronto pro almoço de domingo.'),
])
CAP = O([
 ('cap1','Capítulo um. Quem manda na cozinha.'),('cap2','Capítulo dois. O genro e o padrasto.'),('cap3','Capítulo três. Irmã é pra essas coisas.'),
 ('cap4','Capítulo quatro. Bolo na praia.'),('cap5','Capítulo cinco. Pizza contra praia.'),('cap6','Capítulo final. O verdadeiro culpado.'),
 ('cap7','Capítulo extra. Depois do culto.'),('cap8','Epílogo. Todo domingo tem mais.'),
])
json.dump({'ann':ANN,'com':COM,'tut':TUT,'cap':CAP},open('lines.json','w'),ensure_ascii=False,indent=1)
def batches(group, d, direction, limit=470):
    out=[]; cur=[]; 
    def size(c): return len((direction+' '+' [long pause] '.join(t for _,t in c)).encode())
    for k,t in d.items():
        if cur and size(cur+[(k,t)])>limit: out.append(cur); cur=[]
        cur.append((k,t))
    if cur: out.append(cur)
    return [{'group':group,'keys':[k for k,_ in b],'text':direction+' '+' [long pause] '.join(t for _,t in b),'bytes':size(b)} for b in out]
B = batches('ann',ANN,'[epic fighting game announcer, powerful and hyped]') + batches('com',COM,'[funny energetic sports commentator]') + batches('tut',TUT,'[friendly announcer, clear]') + batches('cap',CAP,'[epic movie trailer narrator, deep and dramatic]')
json.dump(B,open('batches.json','w'),ensure_ascii=False,indent=1)
for i,b in enumerate(B): print(i,b['group'],len(b['keys']),b['bytes'])
print('total', sum(b['bytes'] for b in B))
