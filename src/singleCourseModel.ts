export const singleChapters=[
  {id:'scene',path:'single-gpu',title:'3D-сцена',description:'Поверни остров с маяком и посмотри, как камера, разрешение и свет меняют картинку.',terms:'остров маяк камера проекция перспектива каркас освещение нормаль растеризация rasterization пиксели фрагмент'},
  {id:'path',path:'single-gpu/path',title:'Путь кадра',description:'Проследи путь команд от процессора до видеокарты и узнай, как GPU работает над многими точками сразу.',terms:'CPU GPU видеопамять VRAM очередь команд конвейер draw call инстансинг волна дивергенция wave трассировка лучей ray tracing'},
  {id:'camera',path:'single-gpu/camera',title:'Камера и экран',description:'Двигай указатель и сравнивай вид сверху с проекцией в пикселях. Найди границы видимости.',terms:'проекция перспектива угол обзора FOV viewport поле зрения отсечение clipping координаты NDC'},
  {id:'face',path:'single-gpu/face',title:'Геометрия',description:'Собери грань блока из двух треугольников и проверь, кому достанутся пиксели на диагонали.',terms:'меш mesh вершина вершины индексы буфер вершин индексов vertex index треугольники растеризация'},
  {id:'vertex',path:'single-gpu/vertex',title:'Цвет вершин',description:'Выбери точку внутри треугольника и узнай, как расстояние до каждой вершины меняет цвет.',terms:'интерполяция барицентрические координаты веса RGB перспектива шейдер barycentric interpolation'},
  {id:'texture',path:'single-gpu/texture',title:'Цвет и текстуры',description:'Выбери пиксель на мозаике и сравни два способа чтения текстуры.',terms:'пиксельный шейдер shader UV RGB текстура тексель texel сэмплер билинейная фильтрация интерполяция'},
  {id:'depth',path:'single-gpu/depth',title:'Глубина',description:'Поменяй порядок рисования непрозрачных блоков и посмотри, какой цвет останется в буфере.',terms:'буфер глубины z-buffer depth test перекрытие видимость цвет пикселя память'},
  {id:'buffers',path:'buffers',title:'Буферы на 1 GPU',description:'Найди байты пикселя, сравни цвет и глубину, измени данные грани и оцени расход видеопамяти.',terms:'буфер вершин индексов констант vertex index constant buffer цвет глубина пиксель двойная тройная буферизация цепочка обмена swap chain VRAM видеопамять разрешение кадра RecordMain RecordOutput байты RGBA8 шаг строки row pitch смещение выравнивание'},
  {id:'blend',path:'single-gpu/blend',title:'Прозрачность',description:'Наложи два цветных стекла на пейзаж и проверь, как порядок слоёв влияет на цвет пикселя.',terms:'стекло прозрачные объекты смешивание цветов альфа alpha blending RGBA сортировка'},
  {id:'samples',path:'single-gpu/samples',title:'Сглаживание',description:'Увеличь край паруса и сравни одну пробу в центре пикселя с четырьмя пробами MSAA.',terms:'MSAA SSAA anti-aliasing покрытие ступеньки край resolve пробы сэмплы'},
  {id:'screen',path:'single-gpu/screen',title:'Вывод на экран',description:'Проследи, как два буфера меняются ролями при показе нового кадра.',terms:'экран монитор кадры показ двойная буферизация цепочка обмена swap chain Present VSync разрыв частота обновления Гц'},
  {id:'time',path:'single-gpu/time',title:'Время кадра',description:'Измени время работы CPU и GPU и найди этап, который ограничивает частоту кадров.',terms:'производительность скорость FPS задержка узкое место синхронизация fence параллельная работа'},
  {id:'shading',path:'single-gpu/shading',title:'Шейдеры вокселей',description:'Проследи путь от видимости чанка до освещённого пикселя и сравни с SingleGPU.',terms:'MGPU-Voxels SingleGPU PCF тени SSAO фильтр размытие освещение Lambert Ламберт Blinn Phong Фонг Fresnel Шлик frustum отсечение листва сетка UV F3 снег вода небо SSAA mipmap mip-уровни normal mapping TBN карта нормалей биллборд TreeSprite спрайты'},
  {id:'effects',path:'single-gpu/effects',title:'Графические эффекты',description:'Измени параметры шейдеров на примерах из репозитория.',terms:'алгоритмы графики рендеринг освещение отражения постобработка'},
  {id:'terms',path:'single-gpu/terms',title:'Словарь',description:'Найди термин по русскому или английскому названию и открой опыт с примером.',terms:'словарь рендеринга термины определения перевод'},
  {id:'test',path:'single-gpu/test',title:'Итоговый тест',description:'Реши задачи о рендере на одной видеокарте и повтори темы, в которых были ошибки.',terms:'проверка знаний вопросы тест'}
] as const

export type SingleChapter=typeof singleChapters[number]
export type SingleTopic=Exclude<SingleChapter['id'],'test'|'terms'>

// Only the legacy buffers link needs redirecting. Keep the selected effect in the URL.
export function singleCoursePath(path:string){
  return path==='single-gpu/buffers'?'buffers':path
}

export function singleChapterFor(path:string){
  path=singleCoursePath(path)
  if(path.startsWith('single-gpu/effects/'))path='single-gpu/effects'
  return singleChapters.find(c=>c.path===path) ?? (path.startsWith('single-gpu/')?singleChapters[0]:undefined)
}
