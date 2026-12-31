import {transferSize,type Layout} from './dualBufferModel'

export const chapters=[
  {id:'intro',path:'dual-gpu',title:'Основы',description:'Как процессор, две видеокарты и монитор работают над одним кадром.',terms:'адаптер устройство CPU GPU память VRAM DirectX 12 DX12'},
  {id:'methods',path:'dual-gpu/methods',title:'Как делить работу',description:'Что можно делить между картами и какие данные придётся пересылать.',terms:'способы разделения SFR AFR кадры объекты этапы эффекты размытие'},
  {id:'split',path:'dual-gpu/split',title:'Разделение экрана',description:'Где проходит граница кадра и почему обе карты могут рисовать всю сцену.',terms:'Split Frame Rendering SFR MGPU-SFR scissor сборка Present'},
  {id:'cpu',path:'dual-gpu/cpu',title:'CPU и 2 GPU',description:'Как процессор распределяет работу между двумя видеокартами и согласует их очереди.',terms:'CPU и две видеокарты CPU с двумя GPU процессор распределение работы синхронизация двух GPU очередь команд fence Signal Wait WaitForFenceValue MGPU-SFR'},
  {id:'balance',path:'dual-gpu/balance',title:'GPU разной мощности',description:'Как CPU по времени работы двух карт выбирает долю кадра для каждой.',terms:'CPU процессор распределение нагрузки между двумя GPU балансировка разные видеокарты мощнее быстрее медленнее производительность замеры timestamp автоподбор долей'},
  {id:'camera',path:'dual-gpu/camera',title:'Поворот камеры',description:'Как CPU меняет границу между GPU, когда вместо неба в кадре появляется лес с тенями.',terms:'динамическая балансировка перераспределение нагрузки между двумя GPU при повороте камеры небо сложная сцена лес тени задержка замеры SFR'},
  {id:'moving',path:'dual-gpu/moving-load',title:'Камера и разные GPU',description:'Как CPU делит движущуюся сцену, если одна видеокарта вдвое быстрее другой.',terms:'поворот камеры GPU в два раза мощнее вдвое быстрее небо лес сложная сцена перераспределение нагрузки прогноз стоимость полос замеры разная мощность'},
  {id:'unseen',path:'dual-gpu/unseen',title:'За краем кадра',description:'Как CPU прогнозирует нагрузку двух GPU, когда после резкого поворота появляется новая часть сцены.',terms:'резкий поворот камеры новая сложная часть сцены прогноз нагрузки нет истории прошлый предыдущий кадр две GPU видимость оценка перекрытие листва'},
  {id:'assist',path:'dual-gpu/assist',title:'Помощь в том же кадре',description:'Может ли свободная GPU помочь занятой, если CPU ошибся с прогнозом?',terms:'две GPU помощь второй видеокарте в этом же кадре перераспределение нагрузки ошибка прогноза простой очередь задач тайлы резерв CPU work stealing'},
  {id:'reserve',path:'dual-gpu/reserve',title:'Сколько задач оставить?',description:'Как CPU выбирает резерв для двух GPU и пополняет очереди до того, как карты останутся без работы.',terms:'CPU размер резерва запас задач сколько задач оставить резерв помощь в этом же кадре простой ожидание двух видеокарт очереди скорость пополнение распределение нагрузки'},
  {id:'buffers',path:'dual-buffers',title:'Буферы на 2 GPU',description:'Как выбрать цвет пикселя, когда в одну точку попали два объекта.',terms:'цвет глубина пиксель RGBA обмен текстура'},
  {id:'sync',path:'dual-gpu/sync',title:'Синхронизация',description:'Когда можно читать чужой результат и заново использовать общую память.',terms:'очередь fence сигнал ожидание Signal Wait барьер ресурс копирование'},
  {id:'speed',path:'dual-gpu/speed',title:'Скорость и обмен',description:'Как найти медленный этап и оценить время передачи кадра.',terms:'нагрузка баланс время кадра FPS пропускная способность PCIe производительность'},
  {id:'chunks',path:'voxel-gpu',title:'Чанки на 2 GPU',description:'Как можно распределить воксельный мир и сохранить правильный порядок поверхностей.',terms:'MGPU-Voxels чанки вода листва глубина слияние'},
  {id:'effects',path:'dual-gpu/effects',title:'Эффекты на 2 GPU',description:'Сравни размещение проходов и передачу ресурсов в проектах Multi-GPU-Render-DX12.',terms:'алгоритмы эффекты обмен общие ресурсы cross adapter гибридные вычисления shared hybrid compute'},
  {id:'test',path:'dual-gpu/test',title:'Итоговый тест',description:'Проверь, как ты выбираешь способ рендера, находишь ошибки и считаешь время кадра.',terms:'вопросы проверка знаний тест'}
] as const
export type Chapter=typeof chapters[number]
export type Topic=Exclude<Chapter['id'],'test'>
export function chapterFor(path:string){
  if(path.startsWith('dual-gpu/effects/'))path='dual-gpu/effects'
  return chapters.find(c=>c.path===path) ?? (path.startsWith('dual-gpu/')?chapters[0]:undefined)
}

// A frozen snapshot during the exchange of frame 42. The first wait
// protects the reader, the reverse one protects the next writer.
export const syncSteps=['Рисование','Копия','Сигнал','Чтение','Освобождение','Новая запись']
export function syncState(step:number,waitReady:boolean,waitFree:boolean){
  const ready=step>=2?42:41
  const free=step>=4?42:41
  const earlyRead=!waitReady
  const earlyWrite=!waitFree
  // In the unsafe schedules we illustrate one possible race, not a
  // reproducible outcome of concurrent reads and writes on hardware.
  const readAt=earlyRead?0:3
  const writeAt=earlyWrite?3:5
  const shared=step>=writeAt?43:step>=1?42:41
  const received=step<readAt?null:earlyRead?41:earlyWrite?43:42
  return {ready,free,shared,received}
}

export function linkBudget(layout:Layout,width:number,height:number,fps:number,gbps:number){
  const {total}=transferSize(layout,width,height)
  const ms=total/(gbps*1e6)
  const required=total*fps/1e9
  return {bytes:total,ms,required,frameMs:1000/fps,utilization:required/gbps}
}
