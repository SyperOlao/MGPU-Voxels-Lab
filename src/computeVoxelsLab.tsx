import type {LessonFrame} from './lessonView'
import type {StepId} from './computePaths'
import {source,hex,type Experiment} from './computeVisual'
import {Stack} from './lessonFigures'
import {Matrix} from './renderView'
import {applyEdits,generateBlocks} from './blockGeneration'
import {faceRows,finishMesh,haloSample,lodSample} from './computeMesh'

export function voxelsLab(id:StepId<'voxels'>,{value:v,option:o,slider,choose}:Experiment):LessonFrame{
  switch(id){
    case 'generate':{
      const data=generateBlocks(42,[0,0,0])
      const at=4*128,edits=new Map<number,number>()
      if(o)edits.set(at+v,o===1?0:9)
      const {words,packed}=applyEdits(data.cells,edits)
      const rows=(a:Uint8Array)=>Array.from(a.slice(at,at+4),(n,i)=>'Байт '+i+' · ID '+n)
      return {
        title:'Как четыре блока попадают в одно слово?',
        body:'Generate заполняет 256 столбцов чанка. Если настройки и высота допускают жилы, Veins добавляет руду. Затем 1 024 потока применяют правки, каждый к своим четырём байтам. Выбери байт в слове № 128.',
        controls:<>{slider('Номер байта',0,3)}{choose('Правка',['Без правки','Удалить','Вода'])}</>,
        figures:<><Stack label="До ApplyEdits" rows={rows(data.cells)} active={v}/><Stack label={hex(words[128])} rows={rows(packed)} active={v}/></>,
        result:'Код правки '+(o===0?0:o===1?1:10)+'. '+['Ноль сохраняет исходный блок.','Единица явно записывает воздух.','Код 10 превращается в ID 9.'][o]+' Меняется только выбранный байт.',
        code:[source('edits','ApplyEdits',[198,200,209,212],'Запись одного слова одним потоком защищает соседние правки.'),
          source('dispatch','Запуск',[198,200,202,207],'Между зависимыми проходами движок ставит барьеры.'),
          source('generate','Generate',[126,127],'Группа 8 × 8 обрабатывает 64 столбца.'),
          source('veins','Veins',[173,174],'Одна группа из 64 потоков проверяет соседние источники руды.')]
      }
    }
    case 'lod':{
      const m=lodSample(v,o)
      const view=(label:string,data:number[])=><Matrix label={label} width={8} colors={data.map(n=>['#bccce0','','#b77344','#475f84'][n])}/>
      return {
        title:'Когда GPU сохраняет детали чанка?',
        body:'В области 4 × 4 × 4 каждый столбец голосует верхним занятым блоком. При заполнении меньше половины побеждает воздух. Здесь камень серый, земля коричневая. Слои уложены подряд, по две строки на слой.',
        controls:<>{slider('Занятые блоки',0,64)}{choose('Защита области',['Обычно','Правка','Ствол сверху','Вода рядом'])}</>,
        figures:<>{view('До ReduceLod',m.before)}{view('После RenderBlock',m.after)}</>,
        result:'Бит '+m.bit+' в маске детализации. Старшее слово '+hex(m.mask[1])+'. '+(m.coarse===256?'Метка 256 сохраняет исходные ID всей области.':'Общий ID '+m.coarse+'. '+(o===3?'У воды ячейка сохраняет исходный ID.':'На внешней границе чанка всегда сохраняются исходные блоки.')),
        code:[source('reduce','ReduceLod',[38,40,51,55,61,62],'Древесина, вода, правка и границы высот защищают область от упрощения.'),
          source('read','RenderBlock',[68,71,76],'При чтении дополнительно проверяются шесть соседей.'),
          source('meshJobs','Dispatch',[184,189,194,199,204],'После необязательного ReduceLod идут упаковка, Build и Finish.')]
      }
    }
    case 'halo':{
      const data=haloSample(v,[0,9,3][o]),i=data.at&3
      return {
        title:'Как потоки читают соседний чанк?',
        body:'К кубу 16³ добавляется слой толщиной в блок. На плоскости стыка шейдер читает одну из шести сторон соседа. Рёбра и углы с двумя или тремя внешними координатами остаются пустыми.',
        controls:<>{slider('Координата Z',-1,16)}{choose('Материал соседа',['Воздух','Вода','Камень'])}</>,
        figures:<><Stack label="Локальный адрес" rows={['X = 0, Y = 0','Z = '+v,'Индекс '+data.at,'Поток '+data.wordIndex]} active={1}/>
          <Stack label={hex(data.word)} rows={data.bytes.map((b,j)=>'Байт '+j+' · ID '+b)} active={i}/></>,
        result:'Поток '+data.wordIndex+' записывает байт '+i+' со значением '+data.bytes[i]+'. На 5 832 байта приходится 1 458 слов и 23 группы по 64 потока. Лишние потоки выходят по проверке границы.',
        code:[source('halo','PackHalo',[85,89,94,102,105,106],'Младший байт соответствует меньшему адресу.'),
          source('meshJobs','Группы',[193,194],'В одной группе 64 потока записывают до 256 байт.')]
      }
    }
    case 'faces':{
      const m=faceRows(o+1,v,false),merged=faceRows(o+1,v,true)
      const view=(label:string,slots:number[])=><Matrix label={label} width={6} colors={slots.map(s=>s<0?'#b8c6d8':['#215eae','#177455','#8444a4','#984633'][s%4])} values={slots.map(s=>s<0?'':String(s))}/>
      return {
        title:'Кто записывает грань на стыке?',
        body:'Группа 16 × 16 строит строки битов для каждого материала. В окне 6 × 4 сосед закрывает верхние четыре центральные клетки, если его класс равен классу владельца или выше. У воздуха класс 0, у воды 1, у листвы 2, у непрозрачных блоков 3.',
        controls:<>{choose('Владелец',['Вода','Листва','Камень'])}{slider('Класс соседа',0,3)}</>,
        figures:<>{view('Номера граней',m.slots)}{view('После MergeRows',merged.slots)}</>,
        result:'Маска первой строки '+m.rows[0].toString(2).padStart(6,'0')+'. Открыто граней — '+m.visible+', после объединения прямоугольников — '+merged.count+'. Одинаковые номера справа обозначают один прямоугольник.',
        code:[source('mask','Build',[175,178,179,180],'InterlockedOr объединяет записи потоков. Барьеры разделяют очистку, запись и чтение.'),
          source('rank','Ранг',[187,188,190],'Без склейки номер равен числу единиц выше и левее.'),
          source('merge','MergeRows',[147,148,155,156,160],'Один поток материала вырезает из следующей строки только покрытые биты.')]
      }
    }
    case 'finish':{
      const counts=Array.from({length:96},(_,i)=>[[1,0,3],[2,1,1],[0,2,2],[1,1,1]][i]??[0,0,0])
      const m=finishMesh(v,counts),ends=m.rounds[7]
      const rows=(a:number[][])=>a.slice(0,4).map((r,i)=>'№ '+i+'    '+r.join(' · '))
      return {
        title:'Как собрать 96 срезов в три диапазона?',
        body:'Каждый поток Finish суммирует прямоугольники воды, листвы и непрозрачных блоков своего среза. За семь шагов с расстоянием от 1 до 64 потоки вычисляют суммы с учётом текущего среза. Здесь заполнены только первые четыре среза.',
        controls:<>{slider('Ёмкость буфера',0,24)}{choose('Выбранный срез',['Срез 0','Срез 1','Срез 2','Срез 3'])}</>,
        figures:<><Stack label="Количество по классам" rows={rows(counts)} active={o}/><Stack label="Накопленные суммы" rows={rows(ends)} active={o}/></>,
        result:'Всего '+m.total+'. '+(m.overflow?'Переполнение. Заголовок хранит требуемый размер и флаг 1. Все три счётчика обнулены.':'Начальные позиции среза '+o+' по классам — '+m.first[o].join(', ')+'. В заголовке '+m.header.join(' / ')+'.'),
        code:[source('prefix','Суммы',[221,225,228,230],'На каждом шаге все потоки читают старые значения до записи новых.'),
          source('finish','Finish',[236,239,240,241,243,250],'Начало диапазона равно базе класса плюс накопленная сумма минус собственное количество.')]
      }
    }
  }
}
