import {Diagram,type LessonFrame} from './lessonView'
import type {StepId} from './computePaths'
import {Numbers,source,type Experiment} from './computeVisual'
import {Stack} from './lessonFigures'
import {num} from './renderView'
import {fluidStep,indexExample} from './computeFluid'

export function indexLab(id:StepId<'grid'>,{value:v,option:o,slider,choose}:Experiment):LessonFrame{
  const a=indexExample(v,!!o),key=a.keys[0]
  const controls=<>{slider('Ячейка X частицы 0',-4,9)}
    {(id==='scatter'||id==='offsets')&&choose('Порядок потоков',['По возрастанию','В обратном порядке'])}</>
  switch(id){
    case 'hash':return {
      title:'В какую группу попадёт частица?',
      body:'Делим прогноз положения на радиус сглаживания и округляем вниз. Хеш учитывает координаты внутри блока 50³ и номер самого блока. Остаток от деления на число частиц даёт ключ. Здесь у восьми ячеек Y и Z равны нулю.',
      controls,figures:<><Numbers label="Координата X" values={a.positions} focus={0}/><Numbers label="Ключи по частицам" values={a.keys} focus={0}/></>,
      result:'Хеш '+a.hashes[0]+' даёт ключ '+key+'. В эту группу попали частицы с номерами '+a.indices.slice(a.offsets[key],a.offsets[key]+a.counts[key]).join(', ')+'. Разные ячейки могут получить один ключ, поэтому дальше проверяется расстояние.',
      code:[source('hash','HashCell3D',[48,56,60,61,67],'Преобразование в uint сохраняет арифметику 32-битных слов.'),
        source('predict','UpdateSpatialHash',[125,126,127,129],'Ключ строится по прогнозу, который уже учитывает гравитацию.')]
    }
    case 'counts':return {
      title:'Сколько мест нужно каждому ключу?',
      body:'ClearCounts сбрасывает счётчики и записывает исходные номера частиц. В CalculateCounts каждый поток прибавляет единицу по своему ключу. Атомарное сложение сохраняет обе прибавки, даже если потоки пришли одновременно.',
      controls,figures:<><Numbers label="Ключ каждой частицы" values={a.keys} focus={0}/><Numbers label="Счётчики ключей 0–7" values={a.counts} focus={key}/></>,
      result:'Частица 0 увеличила счётчик '+key+'. Его значение теперь '+a.counts[key]+'. Сумма всех счётчиков равна 8.',
      code:[source('counts','CalculateCounts',[20,21,29,30],'Входные индексы понадобятся для перестановки всех массивов.')]
    }
    case 'scan':return {
      title:'Где начинается диапазон каждого ключа?',
      body:'Разделим восемь счётчиков на два блока по четыре. Сначала дерево сложения собирает сумму блока. Обнуляем корень и идём обратно. Так каждый элемент получает сумму до себя. BlockCombine добавляет сумму предыдущих блоков.',
      controls,figures:<><Numbers label="Суммы внутри блоков" values={a.local} focus={key}/><Numbers label="С учётом переноса" values={a.starts} focus={key}/></>,
      result:'Суммы блоков '+a.sums.join(' и ')+'. Ко второй четвёрке прибавлено '+a.carry[1]+'. Ключ '+key+' займёт '+a.counts[key]+' мест начиная с позиции '+a.starts[key]+'.',
      code:[source('scan','Подъём',[33,41,50],'Каждый следующий уровень удваивает расстояние между элементами.'),
        source('down','Спуск',[52,65,66,67],'Нулевой корень исключает собственный счётчик из суммы.'),
        source('combine','BlockCombine',[83,84],'Суммы блоков проходят ту же процедуру рекурсивно.')]
    }
    case 'scatter':return {
      title:'Как разложить частицы без пересечений?',
      body:'ScatterOutput атомарно увеличивает начало диапазона и получает его прежнее значение как свободную позицию. Поток записывает и ключ, и исходный номер. CopyBack переносит оба результата в рабочие массивы.',
      controls,figures:<><Numbers label="Упорядоченные ключи" values={a.sorted}/><Numbers label="Исходные номера" values={a.indices} focus={a.indices.indexOf(0)}/></>,
      result:'Частица 0 оказалась на позиции '+a.indices.indexOf(0)+'. Поменяй порядок потоков. Порядок ключей сохранится, но частицы с одинаковым ключом могут обменяться местами.',
      code:[source('scatter','ScatterOutput',[41,43,44,52,53],'У каждой операции InterlockedAdd своё возвращённое значение.')]
    }
    case 'offsets':return {
      title:'Как начать поиск с первой частицы группы?',
      body:'Сначала каждому ключу назначается отметка 8 за пределами массива. Когда ключ отличается от предыдущего, поток записывает своё смещение. По одной перестановке Reorder переносит координаты, прогнозы и скорости во временные буферы.',
      controls,figures:<><Numbers label="Первые позиции" values={a.offsets} focus={key}/><Numbers label="X после Reorder" values={a.indices.map(i=>a.positions[i])} focus={a.offsets[key]}/></>,
      result:'Для ключа '+key+' поиск начинается с индекса '+a.offsets[key]+' и заканчивается перед '+(a.offsets[key]+a.counts[key])+'. Групп с отметкой 8 осталось '+a.offsets.filter(x=>x===8).length+'.',
      code:[source('offsets','CalculateOffsets',[16,27,29,30],'Запись нужна только на границе группы.'),
        source('reorder','ReorderCopyBack',[137,138,139,140,149,150,151],'Временные массивы исключают перезапись входных данных во время чтения.')]
    }
  }
}

export function fluidLab(id:StepId<'fluid'>,{value:v,option:o,slider,choose}:Experiment):LessonFrame{
  const dt=(id==='predict'||id==='collide'?v:16)/1000
  const h=(id==='density'||id==='pressure'?v:80)/1000
  const viscosity=(id==='viscosity'?v:5)/10000
  const a=fluidStep(h,dt,viscosity,o*.4)
  const radius=slider('Радиус, мм',24,145),time=slider('Шаг, мс',1,50)
  const cluster=<Diagram label="Соседи в проекции XZ">
    <circle cx="105" cy={77+a.predicted[2]*190} r={h*190} fill="#347dd322" stroke="#347dd3"/>
    {a.points.map(p=><circle key={p.id} cx={105+p.predicted[0]*190} cy={77+p.predicted[2]*190}
      r={p.id?2.3:4} fill={p.id===0?'#ec8529':a.ids.includes(p.id)?'#266dce':'#92a7bd'}/>)}
  </Diagram>
  const speed=(label:string,v:number[])=><Stack label={label} rows={v.map((q,i)=>'XYZ'[i]+'   '+num(q))} active={1}/>
  switch(id){
    case 'predict':return {
      title:'Почему прогноз и шаг симуляции различаются?',
      body:'В опыте 97 частиц. Следим за частицей 0 у дна. ExternalForces меняет вертикальную скорость с учётом гравитации за выбранное время. Для построения индекса шейдер всегда прогнозирует положение на 1/120 секунды.',
      controls:time,figures:<>{speed('После гравитации, м/с',a.vel)}{speed('Прогноз, м',a.predicted)}</>,
      result:'Скорость Y изменилась с −1,5 до '+num(a.vel[1])+' м/с. Прогноз Y равен '+num(a.predicted[1])+' м. При шаге '+v+' мс перемещение до учёта давления составило бы '+num(a.vel[1]*dt*1000)+' мм.',
      code:[source('predict','ExternalForces',[112,115,125],'Прогноз служит входом для хеширования и поиска соседей.')]
    }
    case 'density':return {
      title:'Какие частицы влияют на плотность?',
      body:'Шейдер проверяет 27 ячеек вокруг прогноза и отбрасывает частицы за радиусом в 3D. В плотность входит и сама частица. Два ядра Spiky взвешивают соседей по квадрату и кубу остатка радиуса. Синим показаны соседи, оранжевым — частица 0.',
      controls:radius,figures:<>{cluster}<Stack label="Суммы двух ядер" rows={['Соседей '+a.count,'ρ '+num(a.rho),'ρ ближ. '+num(a.near)]}/></>,
      result:'В радиусе '+v+' мм вкладов в каждую сумму — '+(a.count+1)+'. Ближняя плотность сильнее зависит от самых близких соседей.',
      code:[source('density','Поиск',[162,166,176,183,188,189],'Обход заканчивается при смене ключа. Вклад зависит от фактического расстояния.'),
        source('kernel','Spiky',[36,47],'Коэффициенты нормировки зависят от радиуса.')]
    }
    case 'pressure':return {
      title:'Почему частицы раздвигаются?',
      body:'Обычное давление зависит от отклонения плотности от цели 10 000. Ближнее пропорционально ближней плотности. Шейдер усредняет давления пары и суммирует силы вдоль линии между частицами. Саму частицу здесь пропускаем.',
      controls:radius,figures:<>{cluster}{speed('Ускорение, м/с²',a.acceleration)}</>,
      result:'Давление '+num(a.p)+', ближнее '+num(a.pNear)+'. Соседей '+a.count+'. '+(a.count<8?'При числе соседей меньше восьми включилось дополнительное торможение.':'Дополнительное торможение выключено.'),
      code:[source('press','Два давления',[59,64],'В опыте множители равны 6 и 0,2.'),
        source('gradient','Сила пары',[289,290,297,298],'Градиенты обоих ядер делятся на соответствующие плотности соседа.'),
        source('drag','Торможение',[313,318,320],'Порог определяется количеством соседей.')]
    }
    case 'viscosity':return {
      title:'Как вязкость выравнивает скорости?',
      body:'Каждый сосед тянет скорость частицы к своей. Вес Poly6 быстро убывает с расстоянием. Для повторяемости опыт берёт все скорости из одного снимка после давления. В шейдере чтение и запись идут через общий буфер скоростей.',
      controls:slider('Вязкость × 10 000',0,20),figures:<>{speed('До вязкости, м/с',a.velocity)}{speed('После, м/с',a.updated)}</>,
      result:'Изменение скорости Y за 16 мс равно '+num((a.updated[1]-a.velocity[1])*1000)+' мм/с. Установи ноль, чтобы исключить вклад вязкости.',
      code:[source('viscosity','CalculateViscosity',[369,370,373],'Направление задаёт разность скоростей.'),
        source('poly','Poly6',[24,25,26],'Вес пропорционален кубу разности квадратов радиуса и расстояния.')]
    }
    case 'collide':return {
      title:'Что происходит у дна?',
      body:'UpdatePositions прибавляет к исходной позиции обновлённую скорость за полный шаг. ResolveCollisions переходит в систему координат контейнера. На каждой нарушенной границе позиция ограничивается, а нормальная скорость меняет знак и теряет часть величины.',
      controls:<>{time}{choose('Коэффициент отскока',['0 %','40 %','80 %'])}</>,
      figures:<><Stack label="До ограничения" rows={['Дно −0,5 м','Y '+num(a.next[1]),'Vy '+num(a.updated[1])]} active={1}/>
        <Stack label="После проверки" rows={['Дно −0,5 м','Y '+num(a.resolved.pos[1]),'Vy '+num(a.resolved.vel[1])]} active={1}/></>,
      result:Math.abs(a.next[1])>=.5?'Частица достигла стенки. Вертикальная скорость после контакта '+num(a.resolved.vel[1])+' м/с.':'Частица пока внутри контейнера. Увеличь шаг, чтобы увидеть контакт.',
      code:[source('integrate','UpdatePositions',[384,386,389,390],'Прогноз не подменяет исходную позицию.'),
        source('wall','ResolveCollisions',[76,77,89,91,92],'В опыте система координат контейнера совпадает с мировой.')]
    }
  }
}
