import {Diagram,type LessonFrame} from './lessonView'
import type {StepId} from './computePaths'
import {source,type Experiment} from './computeVisual'
import {Stack} from './lessonFigures'
import {grey,Matrix,num} from './renderView'
import {cloudLayers,displacement,particlePool} from './computeMotion'

export function motionLab(id:StepId<'motion'>,{value:v,option:o,slider,choose}:Experiment):LessonFrame{
  switch(id){
    case 'emit':{
      const a=particlePool(v,0)
      const view=(label:string,ids:number[])=><Matrix label={label} width={4} colors={Array.from({length:8},(_,i)=>ids.includes(i)?'#197958':'#708396')} values={Array.from({length:8},(_,i)=>String(i))}/>
      return {
        title:'Откуда берутся места для новых частиц?',
        body:'В пуле из восьми мест четыре заняты. Для каждой новой частицы поток Consume извлекает свободный индекс, заполняет запись и добавляет индекс в список активных через Append. Зелёным отмечены занятые места. Показан один возможный порядок потоков.',
        controls:slider('Новые частицы',0,4),
        figures:<>{view('До выпуска',[0,1,2,3])}{view('После выпуска',a.alive)}</>,
        result:'Полученные индексы — '+(a.spawned.join(', ')||'нет')+'. Занято '+a.alive.length+' из 8, свободно '+a.dead.length+'. Число запросов в опыте ограничено запасом мест.',
        code:[source('spawn','INJECTION',[31,35,38,40,41],'Двумерная сетка групп по 32 × 32 потока адресует линейный массив.')]
      }
    }
    case 'life':{
      const a=particlePool(2,v/1000),p=a.updated[o]
      return {
        title:'Когда индекс возвращается в пул?',
        body:'Поток вычитает шаг времени из остатка жизни. Истёкшие индексы уходят в DeadParticles, счётчик активных уменьшается. У живых частиц меняются номер кадра атласа, скорость и позиция. Выбери одну из четырёх исходных частиц.',
        controls:<>{slider('Время шага, мс',0,900)}{choose('Частица',['№ 0','№ 1','№ 2','№ 3'])}</>,
        figures:<><Stack label="Перед шагом" rows={['Живых 6','Свободно 2','ID '+o,'Осталось '+num([.1,.4,.7,1][o])+' с']} active={2}/>
          <Stack label="После шага" rows={['Живых '+a.count,'Свободно '+a.dead.length,...(p?['Осталось '+num(p.life)+' с','Кадр '+p.frame]:['ID возвращён'])]} active={2}/></>,
        result:(p?'Скорость '+num(p.velocity)+' м/с, высота '+num(p.y)+' м. ':'Вычисления для этой частицы завершились досрочно. ')+'Возвращённые индексы — '+(a.expired.join(', ')||'нет')+'. Уменьшение счётчика само по себе не уплотняет массив.',
        code:[source('life','SIMULATION',[55,59,62,64,65],'После возврата индекса поток сразу завершается.'),
          source('move','Движение',[69,71,73,74],'Новая скорость участвует в обновлении положения на этом же шаге.')]
      }
    }
    case 'bones':{
      const d=displacement(v,[.1,.4,.7][o])
      const [x,y]=d.total
      return {
        title:'Как смешиваются смещения от четырёх костей?',
        body:'Четвёртый вес дополняет первые три до единицы. В примере оси вращения параллельны Z, матрицы поворота единичные. Для каждой кости шейдер поворачивает плечо вершины и добавляет смещение против линейной скорости. Обе суммы взвешены.',
        controls:<>{slider('Угловая скорость, рад/с',0,12)}{choose('Вес первой кости',['10 %','40 %','70 %'])}</>,
        figures:<><Stack label="Веса костей" rows={d.weights.map((w,i)=>'№ '+i+'   '+num(w*100)+' %')} active={0}/>
          <Diagram label="Смещение вершины">
            <path d="M12 77H198 M105 6V148" stroke="#90a5bc"/>
            <path d={'M105 77l'+(d.angular[0]*110)+' '+(-d.angular[1]*110)} stroke="#2782c9" strokeWidth={4}/>
            <path d={'M'+(105+d.angular[0]*110)+' '+(77-d.angular[1]*110)+'L'+(105+x*110)+' '+(77-y*110)} stroke="#d87922" strokeWidth={4}/>
            <circle cx={105+x*110} cy={77-y*110} r={5} fill="#16835d"/>
          </Diagram></>,
        result:'Вращение синим, линейный вклад оранжевым. Суммарное смещение по X и Y равно ('+num(x)+' и '+num(y)+'). При нулевой угловой скорости остаётся линейный вклад.',
        code:[source('weights','Веса',[34,35,43,46],'Кость с нулевым весом пропускается.'),
          source('spin','Вращение',[56,59,61,65],'Угол зависит от длины перпендикулярной составляющей плеча.'),
          source('sum','Сумма',[67,72,73,75,82],'Каждый поток сохраняет итог для одной вершины.')]
      }
    }
    case 'noise':{
      const data=Array.from({length:24*18},(_,i)=>cloudLayers(i%24/6,Math.floor(i/24)/6,v/50))
      const view=(label:string,values:number[])=><Matrix label={label} width={24} colors={values.map(grey)}/>
      const layers=[data.map(p=>p.r),data.map(p=>.5+p.c),data.map(p=>p.cover)]
      return {
        title:'Как из шума получается неоднородное облако?',
        body:'Семь октав симплексного шума дают поле fBm, которое смещает координаты. Восемь октав с модулем дают гребни, ещё восемь формируют объём. Два семиоктавных слоя уточняют детали. Слева базовое поле с усиленным контрастом, справа выбранный этап.',
        controls:<>{slider('Сдвиг времени',0,50)}{choose('Слой',['Гребни','Детали','Покрытие'])}</>,
        figures:<>{view('Базовое поле fBm',data.map(p=>.5+p.q*5))}{view(['Гребни','Детали','Покрытие'][o],layers[o])}</>,
        result:'Среднее покрытие на сетке 24 × 18 равно '+num(100*data.reduce((s,p)=>s+p.cover,0)/data.length)+' %. В опыте CloudCover = 0,2 и CloudAlpha = 3. Сдвиг меняет координаты слоёв, базовое поле остаётся прежним.',
        code:[source('simplex','Симплекс',[43,45,49,50,51],'Вес каждой из трёх вершин плавно гаснет.'),
          source('fbm','fBm',[57,59,60,61],'Амплитуда следующей октавы составляет 40 % предыдущей.'),
          source('ridge','Гребни',[84,98,103],'Знак первой суммы снимается отдельно у каждой октавы.'),
          source('layers','Детали',[107,115,122,130,135],'Две шкалы времени дают разные скорости деталей.'),
          source('mix','Покрытие',[141,144],'В опыте показывается коэффициент смешивания до окраски.')]
      }
    }
  }
}
