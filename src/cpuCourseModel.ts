import {isCpuGroup} from './cpuPaths'

export const cpuChapters=[
  {id:'frame',path:'cpu-render',title:'Кадр по шагам',description:'Поверни камеру и проследи, что делают процессор и видеокарта от движения мыши до показа кадра.',terms:'CPU GPU процессор ввод мышь обновление сцены камера SampleApp Update Draw Present'},
  {id:'culling',path:'cpu-render/culling',title:'Отбор чанков',description:'Сравни три способа отбора и найди чанки, которые исчезнут при проверке только по центру.',terms:'видимость поле зрения пирамида отсечение границы frustum culling PrepareObjects тени'},
  {id:'mesh',path:'cpu-render/mesh',title:'Сборка меша',description:'Переключи сборку между CPU и GPU и проверь, можно ли использовать результат после новой правки блока.',terms:'главный рабочий поток worker задача фоновая сборка версии блоки меш геометрия загрузка'},
  {id:'sort',path:'cpu-render/sort',title:'Сортировка воды',description:'Посмотри на прозрачные слои с двух сторон и проверь, как порядок рисования меняет цвет.',terms:'прозрачность глубина воды брызги WaterDraw alpha blending сортировка граней'},
  {id:'commands',path:'cpu-render/commands',title:'Команды и очередь',description:'Запиши команды DirectX 12, отправь список и сравни, когда заканчивают работу CPU и GPU.',terms:'список команд запись отправка выполнение command list queue draw call DX12 ExecuteCommandList Present'},
  {id:'resources',path:'cpu-render/resources',title:'Ресурсы и fence',description:'Заполни три набора данных кадра и узнай, когда процессор сможет снова записать в первый.',terms:'синхронизация буферы кадра память переиспользование ожидание очередь GPU FrameRing Acquire fence'},
  {id:'time',path:'cpu-render/time',title:'Время кадра',description:'Настрой время работы CPU и GPU и найди причину пауз на шкале четырёх кадров.',terms:'профилирование профайлер загрузка FPS задержка узкое место производительность простой'},
  {id:'workers',path:'cpu-render/workers',title:'Фоновые задачи',description:'Проследи за очередями чанков и мешей. Сравни загрузку потоков и время самых медленных кадров.',terms:'CPU генерация стриминг планировщик профилирование'},
  {id:'scene',path:'cpu-render/scene',title:'Камера и сцена',description:'Разбери движение камеры, выбор блока, сшивание текстур, деление граней и анимацию скелета.',terms:'CPU движение камера сцена геометрия анимация'},
  {id:'water',path:'cpu-render/water',title:'Обновление воды',description:'Перекрой водопад и проверь, какие ячейки, чанки и грани придётся обновить перед отправкой на GPU.',terms:'CPU вода русло симуляция осадки'},
  {id:'prepare',path:'cpu-render/prepare',title:'Подготовка DX12',description:'Разбери подготовку геометрии, теней и SSAO. Выбери адаптеры и выдели память для дескрипторов.',terms:'CPU DX12 DirectX устройства ресурсы память'},
  {id:'terms',path:'cpu-render/terms',title:'Словарь',description:'Найди термин по русскому или английскому названию и перейди к примеру.',terms:'процессор словарь переводы определения термины'},
  {id:'test',path:'cpu-render/test',title:'Итоговый тест',description:'Реши одиннадцать задач о подготовке кадра и вернись к темам, в которых были ошибки.',terms:'проверка знаний контрольные вопросы тест'}
] as const

export type CpuChapter=typeof cpuChapters[number]
export type CpuTopic=Exclude<CpuChapter['id'],'terms'|'test'>

export function cpuChapterFor(path:string){
  return cpuChapters.find(c=>c.path===path||(isCpuGroup(c.id)&&path.startsWith(c.path+'/'))) ?? (path.startsWith('cpu-render/')?cpuChapters[0]:undefined)
}
