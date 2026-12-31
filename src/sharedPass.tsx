import {useState} from 'react'
import {Choices,LessonSteps,Slider,type LessonFrame} from './lessonView'
import {Stack} from './lessonFigures'
import {num,snippet} from './renderView'
import {sharedFootprint} from './effectModel'

export function SharedPass(){
  const [index,show]=useState(0),[width,resize]=useState(961),[step,advance]=useState(1),[busy,change]=useState(1)
  const {row,pitch,heap,padding}=sharedFootprint(width,1080)
  const state=['Создать','Открыть','Закрыть HANDLE','Разместить']
  const load=<Choices label="Вторая карта" options={['Свободна','Занята']} value={busy} set={change}/>
  const steps:LessonFrame[]=[
    {
      title:'Сколько памяти выделить под общую текстуру?',
      body:'Для одной области RGBA8 высотой 1080 пикселей считаем полезную длину строки. В примере шаг строки кратен 256 байтам, размер выделения — 64 КиБ. Движок запрашивает фактическую раскладку у устройства.',
      figures:<><Stack label="Строка" rows={[width+' × 4 Б',num(row)+' Б','Шаг · '+num(pitch)]} active={2}/>
        <Stack label="Общая память" rows={['КиБ · '+num(heap/1024),'Запас, Б',num(padding)]} active={0}/></>,
      controls:<Slider label="Ширина" min={896} max={1024} value={width} set={resize}/>,
      result:'На выравнивание уходит '+num(padding)+' Б. Сравни ширины 960 и 961. При добавлении одного пикселя меняется шаг каждой строки.',
      code:[snippet('heap','Общая куча',[21,22,25,26,34],'Общая текстура хранится построчно. Полезная область копирования может быть меньше выделенной памяти.','RowPitch = '+pitch,'size = '+heap)]
    },{
      title:'Как два устройства открывают одну область?',
      body:'Первое устройство создаёт кучу и получает временный HANDLE. Второе открывает ту же память через этот дескриптор. Затем программа закрывает HANDLE и создаёт на каждом устройстве объект ресурса.',
      figures:<><Stack label="GPU 1" rows={['Куча',step<2?'HANDLE открыт':'HANDLE закрыт',step===3?'Ресурс 1':'Ожидание']} active={step===3?2:1}/>
        <Stack label="GPU 2" rows={[step?'Та же куча':'Нет доступа',step===3?'Ресурс 2':'Ожидание']} active={step===3?1:0}/></>,
      controls:<Choices label="Шаг открытия" options={state} value={step} set={advance}/>,
      result:['HANDLE связывает два API-объекта с одной областью.','Теперь у каждого устройства своя ссылка на память.','Ссылки на кучу остаются действительными.','Содержимое общее. Для согласования операций записи и чтения требуется отдельный механизм.'][step],
      code:[snippet('handle','Память',[[40],[47,48],[51,53],[55,58,59]][step],'Временный HANDLE закрывается после OpenSharedHandle.'),snippet('fence','Общий fence',[42,43,46,49,51],'Для fence есть собственный дескриптор и отдельные флаги совместного доступа.')]
    },{
      title:'Всегда ли карты ждут друг друга?',
      body:'Сравним три реальные схемы. SFR собирает две области одного кадра. DOF использует цвет и веса предыдущего кадра. В MGPU-SSR каждая карта продвигает свою очередь, а перед отправкой следующего SSR проверяется локальный fence второй карты.',
      figures:<><Stack label="GPU 2" rows={['SFR · кадр 42','DOF · кадр 42','SSR · кадр 42']} active={2}/>
        <Stack label="Условие" rows={['Обе части 42','Готов DOF 41',busy?'SSR · пропуск':'SSR · отправка']} active={2}/></>,
      controls:load,
      result:busy?'SSR пропускает новый запуск, пока очередь занята. Момент получения свежего результата зависит от хода работы адаптеров.':'Новый SSR можно отправить при наличии ресурса кадра. Общего межадаптерного fence в этой ветке нет.',
      code:[snippet('busy','SSR',[550,551,553],'Если предыдущая отправка ещё выполняется, новый список не записывают.','busy = '+!!busy),
        snippet('asyncSsr','Очереди',[1094,1095,1096],'Комментарий к реализации MGPU-SSR прямо описывает асинхронный обмен.'),
        snippet('signal','SFR · сигнал',[1432,1433],'Сигнал следует за отправкой команд первой карты.'),snippet('join','SFR · сборка',[1443,1444,1446],'Сначала завершается локальная отрисовка, затем очередь ждёт соседа.'),
        snippet('dofSync','DOF · обмен',[884,888,894,895],'Каждая очередь отправляет сигнал после своей части работы.'),snippet('gather','DOF · кадр 41',[899,902,908,909],'Композиция кадра 42 использует готовый результат кадра 41.')]
    }
  ]
  return <section className="card panel renderLab">
    <LessonSteps names={['Выравнивание','Дескриптор','Ожидания']} index={index} select={show} step={steps[index]} label="Общие ресурсы DX12"/>
    <p className="renderNote"><a className="textlink" href="#dual-gpu/effects/ssr">Сравнить передачу эффектов</a></p>
  </section>
}
