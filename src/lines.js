// Everything people say, in Slovak. tools/voices.py turns each line into public/snd/v/<id>.mp3.
// voice: [speed, pitch] applied to the recorded Slovak voice model.
export const VOICE={mum:[1.0,.96],you:[1.08,.84],kov:[.95,.90],hud:[.92,.68],jano:[.86,.62],sused:[1.0,.70],suseda:[1.05,1.0],vodic:[1.1,.72],policajt:[.95,.66],skolnik:[1.0,.67],matus:[1.05,.80],nina:[1.08,1.06]};
export const NAME={mum:'Mama',you:'Ja',kov:'Pani Kováčová',hud:'Pán Hudák',jano:'Dedo Jano',sused:'Sused',suseda:'Suseda',vodic:'Vodič',policajt:'Policajt',skolnik:'Školník',matus:'Matúš',nina:'Nina'};
export const LINES={
  wake:['you','Ešte päť minút... Nie. Dnes bude dobrý deň.'],
  mum1:['mum','Dobré ráno! Rovno do školy, prilbu na hlavu a dnes žiadne problémy. Sľubuješ?'],
  you1:['you','Sľubujem.'],
  mum2:['mum','Tu máš desať eur na desiatu. A nie na petardy!'],
  late:['skolnik','Zase neskoro! Trieda číslo jeden, ale rýchlo!'],
  kov1:['kov','Dobré ráno. Mobily preč. Dnes budeme riešiť kvadratické rovnice.'],
  kov2:['kov','Hej! Ja som to videla!'],kov3:['kov','Už zase? Zavolám tvojim rodičom!'],kov4:['kov','Von! Na chodbu, ale okamžite!'],
  hud1:['hud','Veľká Morava! Píšte si, v piatok bude písomka.'],
  hud2:['hud','Hej! Ja som to videl!'],hud3:['hud','Už zase? Zavolám tvojim rodičom!'],hud4:['hud','Von! Na chodbu, ale okamžite!'],
  hud5:['hud','To bola... to bola stolička!'],hud6:['hud','Tak. Všetci si otvorte stranu štyridsaťosem.'],hud7:['hud','Čo robíš mimo lavice?!'],
  free:['you','Desať minút po jednej. Konečne sloboda!'],
  bin:['you','Jeden banán. Ani ja by som to nezjedol.'],
  home:['you','Doma. Najprv si niečo objednám na počítači.'],
  drive:['vodic','Si slepý, či čo?!'],
  slow1:['sused','Spomaľ, ty blázon!'],slow2:['sused','Toto nie je pretekárska dráha!'],slow3:['suseda','Ježišmária!'],slow4:['jano','Za mojich čias sme chodili pešo!'],
  bang1:['sused','Chuligáni! Zavolám políciu!'],bang2:['suseda','Moje sliepky! Vy čerti malí!'],bang3:['jano','Počkaj, keď to poviem tvojej mame!'],
  bust:['policajt','Domov. Hneď. A mame ideme zavolať.'],
  mat1:['matus','Ty si legenda! Trčím tu od obeda. Vidíme sa pri vatre!'],mat2:['matus','Mám prázdnu nádrž, kamoš. Dones mi benzín!'],
  nina1:['nina','No konečne! Daj to na plné!'],nina2:['nina','Reprák je mŕtvy. Nemáš doma baterku?'],nina3:['nina','Na najväčšieho grázla v Záskalí!'],
  bell1:['sused','Vidím ťa! Poznám tvojich rodičov!'],bell2:['sused','Haló? Je tu niekto? Zase tie decká!'],
  snack:['you','Na, daj si Horalku. A nikomu ani slovo.'],
  bins:['you','Ty kokso, to bola pecka!'],crash:['you','Au! To bolelo.']};
