function chapter<T extends string>(id:T,title:string,description:string,terms:string){
  return {id,title,description,terms,path:'architecture/'+id}
}

// These eight indices are also used by the embedded lessons in Roadmap and Compute.
export const tours=[
  {...chapter('launch','Запуск','Выбери режим сборки мешей и проследи путь от WinMain до первой отправки команд.','параметры запуска --gpu --culling сцена ресурсы камера WinMain'),module:'SampleApp'},
  {...chapter('click','Клик по блоку','Проведи луч через пиксель. Удали или поставь блок и проверь, какие чанки изменятся.','луч курсор Raycast DDA сосед EditAt установка удаление'),module:'Raycast'},
  {...chapter('cpu','Меш на CPU','Передай снимок чанка рабочему потоку и проверь версию меша перед загрузкой.','процессор очередь dirty поток Greedy маска граней ревизия stale'),module:'MeshScheduler'},
  {...chapter('gpu','Меш на GPU','Разбери работу вычислительного шейдера от загрузки блоков до рисования граней.','видеокарта compute shader MergeRows ExecuteIndirect Finish'),module:'GpuMesher'},
  {...chapter('frame','Кадр DX12','Дождись готовности меша, проверь видимость чанка и пройди пять проходов рендера.','DirectX 12 границы AABB тени SSAO fence Present'),module:'VoxelRenderer'},
  {...chapter('stream','Стриминг','Сдвинь окно камеры, посчитай новые чанки и проверь, вернётся ли правка после выгрузки.','подгрузка выгрузка радиус мир чанки рельеф F9'),module:'TerrainStream'},
  {...chapter('palette','Палитра','Упакуй материалы в локальную палитру чанка и проследи чтение одной ячейки.','сжатие память биты индекс материал блока'),module:'VoxelChunk'},
  {...chapter('profile','Профайлер','Сравни время кадра с работой GPU и разбери запись замеров и автоматические проверки.','производительность бенчмарк CTest CSV F10 F11'),module:'Profiler'}
] as const

export const shortcuts=[
  ['Блоки','ЛКМ','Убрать выбранный блок'],
  ['Блоки','СКМ','Поставить блок у выбранной грани'],
  ['Блоки','B','Открыть выбор материала'],
  ['Блоки','1–9','Выбрать материал по номеру'],
  ['Блоки','Ctrl + клик','Выбрать блок сквозь воду'],
  ['Мир','F1','Настроить мир, дальность, погоду и слот'],
  ['Мир','M','Открыть карты рельефа и климата'],
  ['Мир','+ / −','Увеличить или уменьшить дальность'],
  ['Мир','F5 / F6','Заполнить мир сплошными или случайными блоками'],
  ['Мир','F7 / F8','Выбрать шахматный узор или рельеф'],
  ['Мир','F9','Включить или выключить подгрузку чанков'],
  ['Мир','F12','Сохранить мир или повторить запись после ошибки'],
  ['Мир','Ctrl + F8','Запросить сброс всех правок мира, включая сохранённые. Игра запросит подтверждение.'],
  ['Рендер','G','Переключить сборку мешей между CPU и GPU'],
  ['Рендер','F4','Включить или выключить объединение граней'],
  ['Рендер','F2','Переключить режим отладки'],
  ['Рендер','F3','Показать или скрыть сетку блоков'],
  ['Рендер','F10','Начать или завершить запись замеров в CSV'],
  ['Рендер','F11','Показать или скрыть панель профайлера']
] as const

export const architectureChapters=[
  ...tours,
  chapter('edit','От правки до кадра','Удали блок на стыке чанков и проверь, почему экран обновляется позже мира.','стык граница снимок устаревший меш версия правка публикация'),
  chapter('controls','Управление','Найди клавишу и попробуй переключить способ сборки меша, алгоритм и запись замеров.',shortcuts.map(row=>row.join(' ')).join(' ')),
  chapter('terms','Словарь','Найди название, перевод или определение и открой связанный урок.','термины архитектура сокращения'),
  chapter('test','Итоговый тест','Реши десять задач о работе проекта. После проверки можно вернуться к темам с ошибками.','контроль знаний задания проверка архитектура')
] as const
export type ArchitectureChapter=typeof architectureChapters[number]
export type ArchitectureTopic=Exclude<ArchitectureChapter['id'],'terms'|'test'>

export function architectureChapterFor(path:string){
  const [section,id]=path.split('/')
  if(section!=='architecture')return
  return architectureChapters.find(c=>c.id===id)??architectureChapters[0]
}

export const editStages=['Клик','Снимок','Сверка','Загрузка','Публикация','Кадр']
// A cross section of two 16-wide chunks. Only X can be on a boundary.
export function editTrace(step:number,seam:boolean,repeat:boolean){
  const x=seam?15:14
  const world=repeat&&step>=1?3:2
  const stale=world!==2
  const published=step>=4?world:1
  const displayed=step>=5?published:1
  return {x,world,stale,published,displayed,chunks:seam?2:1}
}
