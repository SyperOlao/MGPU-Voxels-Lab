import {Diagram,type LessonFrame} from './lessonView'
import type {StepId} from './computePaths'
import {source,type Experiment} from './computeVisual'
import {Stack} from './lessonFigures'
import {Matrix,num,rgb} from './renderView'
import {grassPoint,grassSort,grassWind,magnitude,mixVec,sampleWind,size,windStep,type Vec} from './computeWind'

const meanAbs=(a:number[])=>num(a.reduce((s,n)=>s+Math.abs(n),0)/a.length)
export function windLab(id:StepId<'wind'>,{value:v,option:o,slider,choose}:Experiment):LessonFrame{
  const pressure=id==='pressure'||id==='project',iterations=pressure?v:16
  const a=windStep(iterations,id==='inject'||!!o,pressure?4:v,id!=='inject'||!!o)
  const controls=<>{pressure?slider('Итерации Якоби',2,40):slider('Сила источника',0,8)}
    {id==='inject'?choose('Локальный импульс',['Только поток','С импульсом']):choose('Препятствие',['Без стены','Со стеной'])}</>
  const field=(label:string,data:number[],limit:number,signed=false)=>
    <Matrix label={label} width={size} colors={data.map((n,i)=>{
      const t=Math.min(1,Math.abs(n)/limit)
      return a.solid[i]?'#26384d':!signed?rgb([.08+.22*t,.24+.63*t,.43+.54*t]):
        n>0?rgb([.93,.94-.58*t,.98-.8*t]):rgb([.93-.8*t,.94-.56*t,.98-.1*t])
    })}/>
  const speed=(label:string,data:Vec[])=>field(label,data.map(magnitude),8)
  const div=(label:string,data:number[])=>field(label,data,2,true)
  switch(id){
    case 'inject':return {
      title:'Откуда в ячейку пришёл ветер?',
      body:'Для каждой точки сетки 32 × 32 идём против скорости и берём билинейную выборку прошлого поля. Затем добавляем 10 % среднего четырёх соседей, поток слева, затухание и при желании круговой импульс. Чем светлее ячейка, тем выше скорость.',
      controls,figures:<>{speed('Прошлый шаг',a.previous)}{speed('После Inject',a.velocity)}</>,
      result:'Максимум скорости '+num(Math.max(...a.velocity.map(magnitude)))+' ячеек/с. На стене и внешней границе скорость нулевая. В этом пути перенос уже входит в Inject.',
      code:[source('inject','Перенос',[68,69,81,87,90],'Направленный поток добавляется до затухания.'),
        source('back','BacktraceUv',[206,207],'Координата текстуры Y растёт вниз.'),
        source('inlet','Вход',[32,39,42,45],'Из четырёх возможных источников здесь включён один.'),
        source('click','Импульс',[97,100,104],'Локальный импульс действует внутри заданного круга.')]
    }
    case 'div':return {
      title:'Где поток сходится и расходится?',
      body:'Вычитаем горизонтальные скорости слева из скоростей справа, а вертикальные снизу из скоростей сверху. Половина суммы даёт дивергенцию. Оранжевый означает расхождение, синий — сжатие.',
      controls,figures:<>{speed('Скорость',a.velocity)}{div('Дивергенция',a.div)}</>,
      result:'Средний модуль дивергенции '+meanAbs(a.div)+'. Переключи стену и проследи, где появились соседние области разных знаков.',
      code:[source('div','Divergence',[18,29,30,31,32,34],'За твёрдой границей соседняя скорость считается нулевой.')]
    }
    case 'pressure':return {
      title:'Зачем нужны две карты давления?',
      body:'На каждом шаге Якоби поток читает четыре давления из предыдущей карты, вычитает дивергенцию из их суммы и делит на четыре. Новое значение уходит в другую карту. В опыте начинаем с нулевого давления.',
      controls,figures:<>{div('Дивергенция',a.div)}{field('Давление',a.pressure,4,true)}</>,
      result:'После '+iterations+' итераций последняя запись в карте '+(iterations%2?'B':'A')+'. Диапазон давления от '+num(Math.min(...a.pressure))+' до '+num(Math.max(...a.pressure))+'.',
      code:[source('jacobi','Pressure',[35,40,42,43],'При чтении на границе давление приравнивается к нулю.'),
        source('ping','Смена карт',[438,445,448,449,465],'Движок ограничивает число итераций диапазоном от 2 до 40.')]
    }
    case 'project':return {
      title:'Как давление меняет скорость?',
      body:'Из скорости вычитаем центральную разность давлений по каждой оси. Затем в опыте повторно считаем дивергенцию для проверки. Обе карты используют одну цветовую шкалу. Светлые участки ближе к нулю.',
      controls,figures:<>{div('До проекции',a.div)}{div('После проекции',a.after)}</>,
      result:'Средний модуль дивергенции по всей сетке изменился с '+meanAbs(a.div)+' до '+meanAbs(a.after)+'. Конечное число итераций и условия на границах оставляют остаточную дивергенцию.',
      code:[source('project','Project',[36,41,42,44],'Обновлённое поле можно использовать при вычислении изгиба травы.')]
    }
  }
}

export function grassLab(id:StepId<'grass'>,{value:v,option:o,slider,choose}:Experiment):LessonFrame{
  switch(id){
    case 'plant':{
      const data=Array.from({length:20},(_,i)=>grassPoint(i)),p=data[v]
      return {
        title:'Где появится следующий пучок?',
        body:'Первые 16 потоков распределяют пучки по сетке 4 × 4 и сдвигают каждый центр до 40 % ширины ячейки. Для оставшихся потоков координаты выбираются по всему полю. Номер пучка задаёт также размер, поворот и фазу ветра.',
        controls:slider('Номер пучка',0,19),
        figures:<><Diagram label="Поле XZ">
          {[0,1,2,3,4].map(i=><path key={i} d={'M33 '+(5+i*36)+'h144 M'+(33+i*36)+' 5v144'} stroke="#91a6bd"/>)}
          {data.map(({x,z},i)=><circle cx={105+x*36} cy={77+z*36} key={i} r={v===i?5:3} fill={v===i?'#dd712e':i<16?'#148367':'#416dc6'}/>)}
        </Diagram><Stack label={'Пучок '+v} rows={['X '+num(p.x),'Z '+num(p.z),'Масштаб '+num(p.scale),'Поворот '+num(p.rotation),'Фаза '+num(p.phase)]}/></>,
        result:v<16?'Столбец '+v%4+', строка '+Math.floor(v/4)+'. Пучок остаётся внутри своей ячейки.':'Ячейки закончились. Этот пучок может попасть в любую точку поля.',
        code:[source('seed','ComputeGrass',[380,381,387,403,405,408,414],'Один поток заполняет одну запись GrassData.'),
          source('rand','RandRange',[90,95],'Результаты синуса в браузере и на GPU могут немного отличаться.')]
      }
    }
    case 'bend':{
      const a=windStep(16,true,4,true)
      const sample=sampleWind(a.projected,o?11.5:v,15.5)
      const fluid:Vec=[sample[0]*.25*2.75,sample[1]*.25*2.75]
      const analytic:Vec=[2.85,0],field=o?mixVec(analytic,fluid,v/100):fluid
      const speed=Math.min(6,magnitude(field)*(o?2:1.45))
      const g=grassWind(speed,o)
      return {
        title:'Как карта ветра влияет на объём работы?',
        body:'Ближайший LOD берёт ветер только из карты. Положение пучка определяет силу порыва и число сегментов. На дальних уровнях шейдер смешивает карту с аналитическим ветром. Зелёная линия показывает выбранный вектор, оранжевая — аналитический.',
        controls:<>{o?slider('Доля карты, %',0,100):slider('Ячейка поля X',0,31)}{choose('Уровень',['LOD 0','LOD 1','LOD 2'])}</>,
        figures:<><Diagram label="Векторы ветра">
          <path d="M20 77H198 M32 12V142" stroke="#95a7bb"/>
          {[analytic,field].map(([x,y],i)=><path key={i} d={'M32 77l'+x*19+' '+(-y*19)} stroke={i?'#168964':'#cf6c22'} strokeWidth={i?4:8} strokeLinecap="round"/>)}
        </Diagram><Stack label="На один пучок" rows={['Скорость '+num(speed),'Стеблей '+g.blades,'Сегментов '+g.segments,'Вершин '+g.vertices]} active={3}/></>,
        result:'Вклад в счётчик видимых вершин равен '+g.blades+' × '+g.segments+' × 6 = '+g.vertices+'. '+(o?'Дальние пучки получают по одному сегменту на стебель.':'К четырём базовым сегментам ветер может добавить ещё два.'),
        code:[source('windSelect','Выбор поля',[469,470,471,477,478],'Для LOD 0 важна локальная выборка карты.'),
          source('sample','Выборка',[206,212,213],'В опыте размер ячейки в мире равен 0,25.'),
          source('lod0','Ближний LOD',[290,310,311],'Множитель изгиба в опыте равен единице.'),
          source('blend','Смешивание',[347,349],'Дополнительное усиление в опыте отключено.'),
          source('flow','Источники',[138,140,143,149],'Аналитическое поле складывает радиальные и направленные источники.'),
          source('expand','Счётчик',[513,514,523,525],'На сегмент приходится шесть вершин.')]
      }
    }
    case 'sort':{
      const stages=grassSort(0,!!o)
      const view=(label:string,i:number)=><Matrix label={label} width={4} colors={stages[i].map(p=>isFinite(p.key)?'#1d699f':'#687485')} values={stages[i].map(p=>p.id===7?'–':String(p.id))}/>
      return {
        title:'Как упорядочить индексы без перестановки травы?',
        body:'Ключ — квадрат расстояния до камеры. В паре из двух 32-битных слов остаётся и индекс пучка. Семь пучков дополняем до восьми мест. Заполнитель и невидимые элементы получают максимальный ключ. На каждом шаге битоническая сеть сравнивает непересекающиеся пары.',
        controls:<>{slider('Шаг сети',0,6)}{choose('Видимость',['Все видны','Скрыть № 2'])}</>,
        figures:<>{view('Исходные индексы',0)}{view('Шаг '+v,v)}</>,
        result:'Ключи по порядку — '+stages[v].map(p=>isFinite(p.key)?num(p.key):'∞').join(' · ')+'. В движке PreSort работает блоками по 2 048, затем OuterSort и InnerSort объединяют блоки.',
        code:[source('keys','CS_Initialize',[40,49,54,56,60],'В старшем слове ключ, в младшем индекс.'),
          source('pairs','Сравнение',[98,100,101,106],'На первом шаге слияния пары зеркальны. Вариант на 64 бита переносит вместе с ключом индекс.'),
          source('bitonic','Порядок запусков',[111,116,120,122,127,133],'Между проходами сортировки стоят барьеры UAV.')]
      }
    }
  }
}
