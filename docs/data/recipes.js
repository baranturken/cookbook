/* Recipe data. Add a recipe to RECIPES; add any new ingredient to CAT first. */
/* Ingredient catalog. fam: g grams, v volume stored in teaspoons, n count, p pinch (never scaled).
   aisle is the mall section on the combined shopping list. */
var AISLES=[['manav','Manav'],['kasap','Et ve tavuk'],['sut','Süt ve yumurta'],['kuru','Kuru gıda'],['sos','Sos, yağ ve konserve'],['baharat','Baharat']];
var CAT={
  chicken:{tr:'tavuk göğsü',en:'chicken breast',aisle:'kasap',fam:'g'},
  garlic:{tr:'sarımsak',en:'garlic',aisle:'manav',fam:'n',u:'diş',bulk:{per:10,u:'baş'}},
  onion:{tr:'taze soğan',en:'spring onion',aisle:'manav',fam:'n',u:'dal'},
  lime:{tr:'limon (lime)',en:'lime',aisle:'manav',fam:'n',u:'adet'},
  egg:{tr:'yumurta',en:'egg',aisle:'sut',fam:'n',u:'adet'},
  butter:{tr:'tereyağı',en:'butter',aisle:'sut',fam:'g'},
  noodle:{tr:'noodle',en:'noodles',aisle:'kuru',fam:'g'},
  starch:{tr:'mısır nişastası',en:'cornstarch',aisle:'kuru',fam:'v'},
  pb:{tr:'fıstık ezmesi',en:'peanut butter',aisle:'kuru',fam:'v'},
  sesame:{tr:'susam',en:'sesame seeds',aisle:'kuru',fam:'v'},
  soy:{tr:'soya sosu',en:'soy sauce',aisle:'sos',fam:'v'},
  darksoy:{tr:'koyu soya sosu',en:'dark soy sauce',aisle:'sos',fam:'v'},
  honey:{tr:'bal',en:'honey',aisle:'sos',fam:'v'},
  vinegar:{tr:'pirinç sirkesi',en:'rice vinegar',aisle:'sos',fam:'v'},
  crisp:{tr:'acı yağ çıtırı',en:'chili crisp',aisle:'sos',fam:'v'},
  oil:{tr:'sıvı yağ',en:'cooking oil',aisle:'sos',fam:'v',ml:true},
  pepper:{tr:'karabiber',en:'black pepper',aisle:'baharat',fam:'p'},
  flakes:{tr:'pul biber',en:'chili flakes',aisle:'baharat',fam:'v'},
  water:{tr:'su',en:'water',fam:'v',nobuy:true},
  pastawater:{tr:'haşlama suyu',en:'noodle water',fam:'v',nobuy:true}
};

var RECIPES=[
{
  id:'peanut-chili-oil-noodles', title:'Fıstık ezmeli acı yağlı noodle', en:'Peanut chili oil noodles', creator:'Braydon Morgan', platform:'YouTube Shorts',
  url:'https://youtu.be/T7bSAh0_CqY', dur:'14 sn', time:'15 dk', base:2, tags:['noodle','acı','vejetaryen'],
  verified:'Malzeme listesi, adımların sırası, 1 yk acı yağ çıtırı ve ⅓ su bardağı yağ videonun açıklamasından.',
  estimated:'Diğer tüm miktarlar videoda yok. Normal bir 2 kişilik porsiyona göre ben yazdım. Tadına göre ayarla.',
  parts:[
    {id:'pot',name:'Noodle tenceresi',hint:'haşla, suyundan ayır, durula'},
    {id:'pan',name:'Soğuk tava',hint:'ocak kapalı, sadece diz'},
    {id:'oil',name:'Küçük tencere',hint:'yağı kızdırmak için'},
    {id:'fin',name:'Son dokunuş',hint:'tabağın üstüne'}],
  ings:[
    {i:'noodle',s:'e',note:'elle kesilmiş kalın noodle ya da herhangi biri',uses:[{p:'pot',q:200}]},
    {i:'pb',s:'e',uses:[{p:'pan',q:6}]},
    {i:'flakes',s:'e',opt:true,uses:[{p:'pan',q:1}]},
    {i:'onion',s:'e',note:'ince dilim',uses:[{p:'pan',q:2},{p:'fin',q:1,note:'süslemek için'}]},
    {i:'sesame',s:'e',uses:[{p:'pan',q:9}]},
    {i:'garlic',s:'e',note:'ince kıyılmış',uses:[{p:'pan',q:3}]},
    {i:'crisp',s:'v',note:'karıştırırken 1 yk, sonunda bir kaşık daha. Yoksa Lee Kum Kee sarımsaklı acı biber sosu da olur; tuz ve sirkeyi biraz kıs.',uses:[{p:'pan',q:3},{p:'fin',q:3,note:'sonunda (miktar tahmin)'}]},
    {i:'vinegar',s:'e',uses:[{p:'pan',q:3}]},
    {i:'darksoy',s:'e',uses:[{p:'pan',q:6}]},
    {i:'oil',s:'v',note:'videoda avokado yağı. Ayçiçeği yağı olur, zeytinyağı olmaz.',uses:[{p:'oil',q:16}]},
    {i:'pastawater',s:'e',opt:true,uses:[{p:'pot',q:9,note:'süzmeden önce ayır'}]},
    {i:'lime',s:'e',opt:true,uses:[{p:'fin',q:.5}]}],
  equip:[
    {id:'pot',n:'Tencere ve süzgeç',en:'pot, colander',use:'noodle haşlama ve durulama'},
    {id:'pan',n:'Geniş, ısıya dayanıklı tava',en:'wide heatproof pan',use:'sos burada kurulur, yağ buraya dökülür'},
    {id:'small',n:'Küçük tencere, sapı uzun',en:'small pot',use:'yağı kızdırmak'},
    {id:'spoon',n:'Ahşap kaşık ve maşa',en:'wooden spoon, tongs',use:'karıştırmak'},
    {id:'spoons',n:'Ölçü kaşıkları',en:'measuring spoons',use:'yk ve çk ölçüleri'},
    {id:'plate',n:'Servis tabağı',en:'plate',use:'bitmiş noodle'}],
  steps:[
    {id:'station',title:'Hazırlık istasyonu',station:['Sarımsağı ince kıy, taze soğanı ince doğra.','Soğuk tavaya sosun malzemelerini ölç.','Her şey elinin altında olsun: yağ dökülürken ara vermek yok.']},
    {id:'boil',title:'Noodle’ı haşla',timer:{key:'boil',label:'Noodle haşlama',presets:[3,4,5],msg:'Noodle hazır. Önce haşlama suyundan ayır, sonra süz ve soğuk suyla durula.'},html:
      '<ul class="big"><li>{noodle@pot} noodle</li><li>Tuzlu suda, paketteki süreden <b>30 sn önce</b> çıkar. Sosu çekerek pişmeyi bitirecek.</li><li>Süzmeden önce {pastawater@pot} haşlama suyu ayır.</li><li>Soğuk suyla durula, birbirine yapışmasın.</li></ul><div class="note">Süreler tahmin. Kalın noodle’da paketteki süreyi esas al. Süre sürerken sıradaki adımda tavayı hazırla.</div>'},
    {id:'pan',title:'Soğuk tavayı kur',html:
      '<p class="lead"><b>Ocak kapalı.</b> Soğuk tavaya sırayla koy:</p><ul class="big"><li>{pb@pan} fıstık ezmesi</li><li>{flakes@pan} pul biber</li><li>{onion@pan} taze soğan</li><li>{sesame@pan} susam</li><li>{garlic@pan} sarımsak</li><li>{crisp@pan} acı yağ çıtırı</li><li>{vinegar@pan} pirinç sirkesi</li><li>{darksoy@pan} koyu soya sosu</li></ul><div class="note">Önce lezzeti kuruyoruz. Isı sonraki adımda yağdan gelecek.</div>'},
    {id:'oil',title:'Yağı kızdır',timer:{key:'oil',label:'Yağ kızarıyor',presets:[2,3],msg:'Yağ yeterince sıcaksa titreşir ve hafif duman çıkarır. Sıradaki adımda tavaya dök.'},html:
      '<p class="lead">Küçük tencerede {oil@oil} yağı yüksek ateşte kızdır, titreşip hafif duman çıkarana kadar.</p><div class="note crit"><b>Dikkat, çok sıcak.</b> Sapı uzun tencere kullan. Tavadaki malzemeler kuru olsun, su sıçratır. Yüzünü uzak tut, yağı yavaş ve alçaktan dök. Bitene kadar çocuk ve hayvanları mutfaktan uzak tut.</div>'},
    {id:'pour',title:'Yağı dök',html:'<p class="lead">Kızgın yağı soğuk malzemelerin üstüne <b>yavaşça</b> dök. Cızırtı gelecek. Hepsini iyice karıştır.</p><div class="note">Sarımsak ve susam yağda kavrulur, pul biber rengini verir.</div>'},
    {id:'toss',title:'Noodle’ı ekle',html:'<ul class="big"><li>Noodle’ı tavaya al, maşayla <b>iyice kapla</b>. Parlak ve yağlı görünmeli.</li><li>Restoran gibi ipeksi olsun istersen: ocağı <b>orta-kısık</b> aç, bir iki yk haşlama suyu ekle, karıştır.</li></ul>'},
    {id:'serve',title:'Servis et',html:'<p class="lead">Ocağı kapat.</p><ul class="big"><li>{onion@fin} taze soğan, süslemek için</li><li>{crisp@fin} acı yağ çıtırı</li><li>{lime@fin} limon, sık</li></ul><div class="note good">Afiyet olsun. Hemen sıcakken ye.</div>'}]
},
{
  id:'honey-garlic-chicken-noodle', title:'Bal sarımsaklı tavuk ve noodle', en:'Honey garlic chicken with noodles', creator:'', platform:'',
  url:'', dur:'', time:'', base:2, tags:['tavuk','noodle','air fryer'],
  verified:'', estimated:'',
  parts:[
    {id:'marine',name:'Marine kasesi',hint:'tavuk ve marine malzemeleri'},
    {id:'nsauce',name:'Noodle sos kasesi',hint:'karıştırıp kenarda bekler'},
    {id:'starch',name:'Nişasta tabağı',hint:'tavuğu kaplamak için'},
    {id:'fryer',name:'Air fryer',hint:'tavuğun üstüne sürülür'},
    {id:'npan',name:'Noodle tavası',hint:'aromalar ve noodle'},
    {id:'hsauce',name:'Bal-sarımsak sos tavası',hint:'küçük tava'},
    {id:'top',name:'Servis',hint:'tabağın üstüne'}],
  ings:[
    {i:'chicken',note:'küp doğranmış, yaklaşık 2 cm',uses:[{p:'marine',q:300}]},
    {i:'garlic',note:'ince kıyılmış',uses:[{p:'hsauce',q:2},{p:'npan',q:1}]},
    {i:'onion',note:'ince halka',uses:[{p:'npan',q:2,note:'beyaz kısım'},{p:'top',q:2,dup:true,note:'yeşil kısım, aynı soğanlardan'}]},
    {i:'soy',uses:[{p:'marine',q:3},{p:'nsauce',q:10},{p:'hsauce',q:6}]},
    {i:'honey',uses:[{p:'nsauce',q:2},{p:'hsauce',q:9}]},
    {i:'vinegar',note:'elma ya da pirinç sirkesi',uses:[{p:'nsauce',q:1},{p:'hsauce',q:1}]},
    {i:'oil',uses:[{p:'fryer',q:3},{p:'npan',q:3}]},
    {i:'egg',uses:[{p:'marine',q:1,note:'çırp, gerekirse yarısını kullan'}]},
    {i:'pepper',uses:[{p:'marine',q:1}]},
    {i:'starch',uses:[{p:'starch',q:9}]},
    {i:'noodle',uses:[{p:'npan',q:225}]},
    {i:'flakes',uses:[{p:'npan',q:.5}]},
    {i:'butter',uses:[{p:'hsauce',q:15}]},
    {i:'water',uses:[{p:'hsauce',q:6}]},
    {i:'sesame',uses:[{p:'top',q:2}]}],
  equip:[
    {id:'board',n:'Kesme tahtası ve bıçak',en:'cutting board, knife',use:'tavuk, sarımsak, taze soğan'},
    {id:'bowlM',n:'Büyük kase ve eldiven',en:'mixing bowl, gloves',use:'tavuk marinesi'},
    {id:'bowlN',n:'Küçük kase',en:'small bowl',use:'noodle sosu'},
    {id:'plate',n:'Düz tabak',en:'plate',use:'nişasta ve kaplama'},
    {id:'spoons',n:'Ölçü kaşıkları',en:'measuring spoons',use:'yk ve çk ölçüleri'},
    {id:'fryer',n:'Air fryer',en:'air fryer',use:'tavuk, 200°C'},
    {id:'brush',n:'Yağ spreyi ya da fırça',en:'oil spray, brush',use:'air fryer yağı'},
    {id:'pot',n:'Tencere ve süzgeç',en:'pot, colander',use:'noodle haşlama'},
    {id:'pan',n:'Geniş tava',en:'large pan, wok',use:'noodle tavası'},
    {id:'saucepan',n:'Küçük tava',en:'small pan',use:'bal-sarımsak sosu, susam kavurma'},
    {id:'tongs',n:'Maşa ya da kaşık',en:'tongs, spoon',use:'çevirmek ve karıştırmak'},
    {id:'thermo',n:'Termometre, varsa',en:'thermometer',use:'tavuğun içi 74°C'}],
  steps:[
    {id:'station',title:'Hazırlık istasyonu',station:['Tava, tencere ve air fryer’ı hazırla.','Sarımsağı, tavuğu ve taze soğanı kes.','Ortak malzemeleri bir kere ölç, kaselere dağıt.']},
    {id:'marinate',title:'Tavuğu marine et',timer:{key:'marinate',label:'Marine',presets:[15],msg:'Marine bitti. Tavuğu nişastayla kaplama zamanı.'},html:
      '<p class="lead">Marine kasesine koy, eldivenli elle karıştır, buzdolabına at.</p><ul class="big"><li>{chicken@marine} tavuk göğsü, küp doğranmış</li><li>{egg@marine} yumurta</li><li>{soy@marine} soya sosu</li><li>{pepper@marine} karabiber</li></ul>'},
    {id:'nsauce',title:'Noodle sosunu karıştır',html:'<p class="lead">Tavuk beklerken noodle sos kasesinde karıştır:</p><ul class="big"><li>{soy@nsauce} soya sosu</li><li>{honey@nsauce} bal</li><li>{vinegar@nsauce} sirke</li></ul>'},
    {id:'coat',title:'Nişastayı bula',timer:{key:'rest',label:'Nişasta dinlenmesi',presets:[5],msg:'Nişasta yumurtanın nemini çekti. Tavukları air fryer’a diz.'},html:
      '<p class="lead">Marine tavuğu nişasta tabağında iyice kapla: {starch@starch} mısır nişastası.</p><div class="note">Air fryer’ı şimdi <b>200°C</b>’de ısıt (3–4 dk). Nişasta yumurtanın nemini çeksin, beyaz lekeler kalmasın.</div>'},
    {id:'fry1',title:'Air fryer: 1. yarı',timer:{key:'fry1',label:'Air fryer, 1. yarı',presets:[5],msg:'Sepeti salla, kuru yerlere yağ sık, ikinci yarıya geç.'},html:
      '<ul class="big"><li>Tavukları <b>tek kat</b> diz.</li><li>Üstüne {oil@fryer} yağ sür ya da sık.</li><li><b>200°C</b>.</li></ul><div class="note">Kalabalıksa iki seferde pişir. Süre başlayınca sıradaki adıma geçip noodle suyunu kaynat.</div>'},
    {id:'boil',title:'Noodle’ı haşla',timer:{key:'boil',label:'Noodle haşlama',presets:[3,4],msg:'Noodle hazır. Süz ve haşlama suyundan ayırmayı unutma.'},html:
      '<ul class="big"><li>{noodle@npan} noodle</li><li>Paketteki süreden <b>1 dk kısa</b> haşla.</li><li>Süzmeden önce {water@hsauce} haşlama suyu ayır.</li></ul>'},
    {id:'fry2',title:'Salla ve çevir: 2. yarı',timer:{key:'fry2',label:'Air fryer, 2. yarı',presets:[4,5],msg:'En büyük parçayı ortadan kes: içi beyaz ve sulu olmalı, pembe kalmamalı. Pembeyse 1 dk daha. Sosa geç.'},html:
      '<p class="lead">Sepeti salla. Kuru kalan yerlere biraz daha yağ sık.</p><div class="note">2 cm küp için toplam 9 dk (5 + 4) yeter; 6 + 6 kurutuyor. Parçalar büyükse 5 dk seç.</div><div class="note">Süre sürerken sıradaki iki adımı (noodle ve sos) hazırla.</div>'},
    {id:'aroma',title:'Noodle tavası',html:
      '<p class="lead">Geniş tavada yağı ısıt, <b>30 sn</b> kavur:</p><ul class="big"><li>{oil@npan} sıvı yağ</li><li>{garlic@npan} sarımsak <span class="alt">(ince kıyılmış)</span></li><li>{onion@npan} taze soğan, beyaz kısımlar</li><li>{flakes@npan} pul biber</li></ul><p class="lead">Sonra noodle’ı, noodle sosunu ve haşlama suyunu ekle. Yüksek ateşte <b>1–2 dk</b> çevir.</p><div class="note">Sarımsak yanmasın. Bitince tabaklara al.</div>'},
    {id:'hsauce',title:'Bal-sarımsak sosu',timer:{key:'hsauce',label:'Sos',presets:[2,3],msg:'Sos koyulaştı. Çıtır tavuğu ekle.'},html:
      '<p class="lead">Küçük tavada orta ateşte:</p><ul class="big"><li>{butter@hsauce} tereyağı, erit</li><li>{garlic@hsauce} sarımsak, 30 sn kavur</li><li>{honey@hsauce} bal</li><li>{soy@hsauce} soya sosu</li><li>{water@hsauce} su</li><li>{vinegar@hsauce} sirke</li></ul><div class="note">Ekledikten sonra 2 dk kaynat, sos hafif koyulaşsın.</div>'},
    {id:'toss',title:'Tavuğu sosla',html:'<p class="lead">Çıtır tavukları sosa ekle, ocağı kapat. <b>20–30 sn</b> çevir, sos her yeri kaplasın.</p><div class="note">Hemen noodle’ın üstüne al. Sosta bekletme, çıtırlık gider.</div>'},
    {id:'serve',title:'Servis et',html:'<ul class="big"><li>{sesame@top} susam, kuru tavada 1 dk kavurup serp</li><li>{onion@top} taze soğan, yeşil kısımlar</li></ul><div class="note good">Afiyet olsun. Sıcak servis et.</div>'}]
}];
