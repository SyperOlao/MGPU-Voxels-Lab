import type {engineChapters} from './engineModel'
import type {examples} from './frameLessonModel'

type ChapterId=typeof engineChapters[number]['id']
export type PracticeId=Exclude<ChapterId,'first-frame'>|typeof examples[number]['id']
type Case=[label:string,args:string,expected:number|boolean]
export type PracticeTask={id:string,href:string,label:string,exercise:Exercise}
export type Practice={tasks:PracticeTask[],id:string}
export type Exercise={
  title:string
  task:string
  signature:string
  preamble?:string
  start:string
  solution:string
  hint:string
  tests:Case[]
  names?:string[]
}

export const exercises:Record<PracticeId,Exercise>={
  win32:{
    title:'Переключи цвет окна по щелчку',
    task:'Исправь обработчик. Если пришёл щелчок левой кнопкой (clicked), смени фон на противоположный. Для других сообщений сохрани текущее значение warm.',
    signature:'bool NextColor(bool warm, bool clicked)',
    start:'return clicked;',
    solution:'if (clicked) return !warm;\nreturn warm;',
    hint:'Оператор ! меняет true на false и наоборот. Проверь два щелчка подряд.',
    tests:[['Первый щелчок','false, true',true],['Второй щелчок','true, true',false],
      ['Тёплый фон без клика','true, false',true],['Холодный фон без клика','false, false',false]]
  },
  loop:{
    title:'Отвяжи движение от FPS',
    task:'Вычисли путь за один кадр в метрах. Скорость speed задана в метрах в секунду, а время dtMs — в миллисекундах. Сохрани дробную часть результата.',
    signature:'double Distance(double speed, int dtMs)',
    start:'return speed / 60;',
    solution:'return speed * (dtMs / 1000.0);',
    hint:'В секунде 1000 мс. При делении двух int дробная часть теряется, поэтому используй 1000.0.',
    tests:[['Короткий кадр','3.0, 8',0.024],['Длинный кадр','3.0, 40',0.12],
      ['Другая скорость','1.5, 20',0.03],['Пауза','3.0, 0',0]]
  },
  simulation:{
    title:'Перенеси остаток времени',
    task:'Сложи остаток lag с длительностью нового кадра dt. Убери все полные шаги по 20 мс и верни время, которое перейдёт в следующий кадр. Все значения в миллисекундах.',
    signature:'int Remainder(int lag, int dt)',
    start:'lag += dt;\nif (lag >= 20) lag -= 20;\nreturn lag;',
    solution:'lag += dt;\nwhile (lag >= 20) lag -= 20;\nreturn lag;',
    hint:'Условие if срабатывает только один раз. Повторяй вычитание в цикле while или возьми остаток от деления с помощью %.',
    tests:[['Шага ещё нет','4, 12',16],['Ровно один шаг','8, 12',0],
      ['Два шага и остаток','15, 30',5],['Долгий кадр','0, 80',0]]
  },
  input:{
    title:'Сдвинь камеру вдоль оси Z',
    task:'Камера смотрит вдоль +Z. За кадр при 60 FPS клавиша W двигает вперёд, S — назад. Вместе они гасят движение. Скорость равна 15 ед/с, с Shift — 150 ед/с. Верни смещение.',
    signature:'double MoveZ(bool w, bool s, bool shift)',
    start:'double speed = 15.0;\nreturn w ? speed / 60 : 0;',
    solution:'double speed = shift ? 150.0 : 15.0;\nint direction = int(w) - int(s);\nreturn direction * speed / 60.0;',
    hint:'При преобразовании в int нажатая клавиша даёт 1, отпущенная — 0. Вычти вклад S из вклада W.',
    tests:[['Только W','true, false, false',0.25],['S с ускорением','false, true, true',-2.5],
      ['W и S','true, true, false',0],['Ускорение без движения','false, false, true',0]]
  },
  setup:{
    title:'Найди дескриптор RTV',
    task:'В куче подряд лежат count дескрипторов, по одному на буфер. Верни смещение в байтах от начала кучи для номера index. Шаг между дескрипторами равен stride. Для неверного номера верни −1.',
    signature:'int RtvOffset(int index, int count, int stride)',
    start:'return index;',
    solution:'if (index < 0 || index >= count) return -1;\nreturn index * stride;',
    hint:'Нумерация начинается с нуля. Последний допустимый номер равен count − 1. Размер шага сообщает устройство.',
    tests:[['Первый буфер','0, 2, 32',0],['Третий буфер','2, 3, 32',64],
      ['Другой шаг','1, 2, 64',64],['За концом кучи','2, 2, 32',-1],['До начала','-1, 3, 32',-1]]
  },
  dx12:{
    title:'Разреши сброс аллокатора',
    task:'Значение completed приходит от fence работающего GPU. Значение target запомнили при отправке команд. Верни true, если память аллокатора уже можно использовать снова.',
    signature:'bool CanReset(unsigned completed, unsigned target)',
    start:'return completed == target;',
    solution:'return completed >= target;',
    hint:'Если очередь уже выполнила более поздние команды, предыдущая работа тоже завершена.',
    tests:[['GPU занят','7, 8',false],['Сигнал достигнут','8, 8',true],
      ['Очередь ушла дальше','11, 8',true],['Первый кадр','0, 0',true]]
  },
  upload:{
    title:'Опубликуй только актуальный меш',
    task:'Верни true, если GPU достиг отметки target и отправленная версия sent совпадает с запрошенной requested. Значение sent = 0 означает пустую очередь.',
    signature:'bool CanPublish(int sent, int requested,\n                int completed, int target)',
    start:'bool ready = completed >= target;\nreturn ready;',
    solution:'bool ready = completed >= target;\nreturn ready && sent != 0 && sent == requested;',
    hint:'Сравни completed с target, а sent с requested. Объедини условия через &&. Готовый меш может уже устареть.',
    tests:[['Загрузка идёт','2, 2, 7, 8',false],['Меш готов','2, 2, 8, 8',true],
      ['Чанк изменился','2, 3, 8, 8',false],['Новая версия готова','3, 3, 12, 9',true],['Очередь пуста','0, 0, 9, 9',false]]
  },
  shaders:{
    title:'Рассчитай яркость одного канала',
    task:'Повтори на C++ расчёт для одного канала RGB. Примени яркость gain от 0 до 100 % к значению color от 0 до 255. Округли до ближайшего целого, половину — вверх.',
    signature:'int Shade(int color, int gain)',
    start:'return color * gain / 100;',
    solution:'return (color * gain + 50) / 100;',
    hint:'Целочисленное деление отбрасывает дробь. Для округления прибавь половину делителя к числителю.',
    tests:[['Полная яркость','168, 100',168],['Половина белого','255, 50',128],
      ['Тёмный оттенок','17, 80',14],['Без света','212, 0',0]]
  },
  resize:{
    title:'Обнови пропорции камеры',
    task:'Верни отношение ширины к высоте клиентской области. Пока хотя бы один размер равен нулю, сохрани прежнее значение previous.',
    signature:'double Aspect(int width, int height, double previous)',
    start:'if (height == 0) return previous;\nreturn width / height;',
    solution:'if (width == 0 || height == 0) return previous;\nreturn double(width) / height;',
    hint:'До деления преобразуй ширину в double. Проверяй оба размера окна до вычисления.',
    tests:[['Обычное окно','960, 600, 1.0',1.6],['Узкое окно','540, 600, 1.6',0.9],
      ['Высота нулевая','960, 0, 1.6',1.6],['Ширина нулевая','0, 600, 0.9',0.9]]
  },
  debug:{
    title:'Найди первый сбой в кадре',
    task:'Верни NoCamera, если камеры нет. Если камера есть, но число видимых чанков равно нулю, верни NoChunks. Если чанки видны, но цвет не перенесён в окно, верни NoOutput. Иначе кадр готов.',
    preamble:'enum Status { NoCamera, NoChunks, NoOutput, Ready };',
    signature:'Status CheckFrame(bool camera, int chunks, bool copied)',
    start:'if (!copied) return NoOutput;\nreturn Ready;',
    solution:'if (!camera) return NoCamera;\nif (chunks == 0) return NoChunks;\nif (!copied) return NoOutput;\nreturn Ready;',
    hint:'Проверяй этапы в порядке их выполнения. Ранний return останавливает поиск на первой причине.',
    names:['NoCamera','NoChunks','NoOutput','Ready'],
    tests:[['Нет данных','false, 0, false',0],['Только небо','true, 0, true',1],
      ['Цвет очистки','true, 4, false',2],['Остров в окне','true, 4, true',3]]
  },
  exit:{
    title:'Защити правки при закрытии',
    task:'Верни true, если можно закрыть окно. При наличии правок (dirty) нужен успех записи (saved) или явный выбор «Выйти без сохранения» (discard). Без правок закрытие свободно.',
    signature:'bool CanClose(bool dirty, bool saved, bool discard)',
    start:'return saved;',
    solution:'return !dirty || saved || discard;',
    hint:'Для разрешения на выход достаточно любого из трёх оснований. Логическое «или» в C++ записывается как ||.',
    tests:[['Мир не менялся','false, false, false',true],['Запись не удалась','true, false, false',false],
      ['Запись завершена','true, true, false',true],['Выход без записи','true, false, true',true]]
  },
  clear:{
    title:'Выбери цвет заливки',
    task:'Верни красную составляющую фона из FirstFrame.cpp. В синем цвете она равна 0.06, в оранжевом — 0.98. После нечётного числа щелчков clicks исходный фон warm меняется на противоположный.',
    signature:'double ClearRed(bool warm, int clicks)',
    start:'if (clicks > 0) warm = !warm;\nreturn warm ? 0.98 : 0.06;',
    solution:'if (clicks % 2 != 0) warm = !warm;\nreturn warm ? 0.98 : 0.06;',
    hint:'Два щелчка возвращают исходный цвет. Остаток от деления clicks на 2 показывает, остался ли щелчок без пары.',
    tests:[['Первый кадр','false, 0',0.06],['Один щелчок','false, 1',0.98],
      ['Двойной щелчок','false, 2',0.06],['Оранжевый в начале','true, 3',0.06]]
  },
  triangle:{
    title:'Переведи вершину в координаты окна',
    task:'В FirstTriangle.cpp верхняя вершина движется по X. Переведи её координату x из диапазона от −1 до 1 в координату на экране от 0 до width. Начало области вывода находится слева.',
    signature:'double ScreenX(double x, int width)',
    start:'return x * width;',
    solution:'return (x + 1.0) * 0.5 * width;',
    hint:'Сдвинь диапазон на единицу вправо, затем уменьши вдвое. Умножь результат на ширину.',
    tests:[['Центр','0.0, 960',480],['Левый край','-1.0, 960',0],
      ['Правый край','1.0, 960',960],['Между краем и центром','-0.5, 800',200]]
  },
  cube:{
    title:'Собери индексы для граней куба',
    task:'Для DrawIndexedInstanced верни число индексов, нужных для faces квадратных граней. Каждая состоит из двух треугольников. Ограничь число граней диапазоном от 0 до 6.',
    signature:'int IndexCount(int faces)',
    start:'return faces * 3;',
    solution:'if (faces < 0) return 0;\nif (faces > 6) faces = 6;\nreturn faces * 2 * 3;',
    hint:'Каждая тройка индексов образует один треугольник. В массиве FirstCube.cpp всего 36 индексов.',
    tests:[['Одна грань','1',6],['Половина куба','3',18],['Весь куб','6',36],
      ['Слишком много граней','8',36],['Отрицательное число','-1',0]]
  },
  texture:{
    title:'Повтори текстуру по оси U',
    task:'Вычисли координату для режима WRAP. Сначала умножь u на число повторов tiles, затем верни дробную часть в диапазоне от 0 включительно до 1 исключительно. Учти отрицательные координаты.',
    preamble:'#include <cmath>',
    signature:'double WrapU(double u, int tiles)',
    start:'double scaled = u * tiles;\nreturn scaled;',
    solution:'double scaled = u * tiles;\nreturn scaled - std::floor(scaled);',
    hint:'Вычти из числа ближайшее целое снизу. Для −0.25 функция std::floor вернёт −1.',
    tests:[['Один рисунок','0.25, 1',0.25],['Граница повторов','0.5, 4',0],
      ['Внутри третьего','0.6, 4',0.4],['Слева от нуля','-0.125, 2',0.75]]
  },
  light:{
    title:'Вычисли яркость грани',
    task:'Значение dot от −1 до 1 показывает, как грань повёрнута к свету. При dot ≤ 0 оставь только фоновый свет ambient. При dot = 1 верни 1. Между ними увеличивай яркость линейно.',
    signature:'double ShadeFace(double dot, double ambient)',
    start:'return ambient + dot;',
    solution:'double diffuse = dot > 0 ? dot : 0;\nreturn ambient + (1.0 - ambient) * diffuse;',
    hint:'Прямой свет может добавить не больше 1 − ambient. Умножь эту разницу на положительную часть dot.',
    tests:[['Обратная сторона','-0.8, 0.2',0.2],['Свет сбоку','0.0, 0.2',0.2],
      ['Под углом','0.5, 0.2',0.6],['Прямой свет','1.0, 0.2',1]]
  },
  camera:{
    title:'Ограничь наклон камеры',
    task:'По примеру FirstCamera.cpp пересчитай угол pitch. При движении мыши вниз на один пиксель (dy = 1) угол уменьшается на 0.2°. Оставь результат в пределах от −85° до 85°.',
    preamble:'#include <algorithm>',
    signature:'double Look(double pitch, int dy)',
    start:'return pitch + dy * 0.2;',
    solution:'pitch -= dy * 0.2;\nreturn std::clamp(pitch, -85.0, 85.0);',
    hint:'Вычти изменение по Y, а затем вызови std::clamp со значением, нижней и верхней границами одного типа.',
    tests:[['Взгляд вниз','0.0, 20',-4],['Взгляд вверх','-5.0, -50',5],
      ['Верхний предел','84.0, -20',85],['Нижний предел','-80.0, 50',-85]]
  },
  instances:{
    title:'Расставь кубы по столбцам',
    task:'Экземпляры нумеруются от нуля по рядам. Верни смещение по X для куба с номером id в сетке со стороной side. Расстояние между центрами равно step, центр сетки совпадает с нулём.',
    signature:'double OffsetX(int id, int side, double step)',
    start:'int column = id / side;\nreturn column * step;',
    solution:'int column = id % side;\ndouble center = (side - 1) * 0.5;\nreturn (column - center) * step;',
    hint:'Остаток от деления номера на side даёт столбец. Для четырёх столбцов середина находится между номерами 1 и 2.',
    tests:[['Один куб','0, 1, 1.0',0],['Левый край','0, 4, 1.0',-1.5],
      ['Новый ряд','4, 4, 2.0',-3],['Последний куб','8, 3, 1.5',1.5]]
  },
  chunk:{
    title:'Найди блок в массиве чанка',
    task:'В чанке 8 × 8 × 8 блоков. В массиве FirstChunk.cpp сначала меняется X, затем Z, затем Y. Верни индекс ячейки с заданными координатами от 0 до 7.',
    signature:'int Index(int x, int y, int z)',
    start:'constexpr int side = 8;\nreturn x + y * side + z;',
    solution:'constexpr int side = 8;\nreturn x + side * (z + side * y);',
    hint:'Сосед по X находится на одну ячейку дальше, следующий ряд по Z — на 8 ячеек, а следующий слой по Y — на 64.',
    tests:[['Конец ряда','7, 0, 0',7],['Новый ряд','0, 0, 1',8],
      ['Следующий слой','0, 1, 0',64],['Последний блок','7, 7, 7',511]]
  },
  world:{
    title:'Определи чанк по координатам мира',
    task:'Мир состоит из 3 × 3 чанков по 8 × 8 блоков в плане. Верни номер чанка от 0 до 8 по мировым координатам X и Z. Нумерация идёт по X, затем по Z. За пределами мира верни −1.',
    signature:'int ChunkAt(int x, int z)',
    start:'return x / 8 + z / 8;',
    solution:'if (x < 0 || z < 0 || x >= 24 || z >= 24) return -1;\nreturn x / 8 + (z / 8) * 3;',
    hint:'Сначала проверь границы мира. Раздели координаты на 8 без остатка и учти три чанка в каждом ряду.',
    tests:[['До стыка','7, 7',0],['За стыком','8, 7',1],['Центр','12, 12',4],
      ['Дальний угол','23, 23',8],['Левее мира','-1, 3',-1],['За последним рядом','0, 24',-1]]
  },
  stream:{
    title:'Найди чанк по обе стороны от нуля',
    task:'Чанк занимает 8 блоков по X. Верни целый номер чанка для мировой координаты блока x. Участок −8…−1 относится к чанку −1, а 0…7 к чанку 0.',
    signature:'int ChunkX(int x)',
    start:'return x / 8;',
    solution:'return x / 8 - (x % 8 < 0);',
    hint:'Частное в C++ округляется к нулю. Вычти единицу при отрицательном остатке. При точном делении коррекция не нужна.',
    tests:[['Начало','0',0],['Шаг вправо','8',1],['Шаг влево','-1',-1],['Граница','-8',-1],['Ещё левее','-9',-2]]
  },
  greedy:{
    title:'Расширь прямоугольник в маске',
    task:'В ряду из восьми клеток начни с позиции i от 0 до 7 и верни длину непрерывной полосы того же материала вправо, включая стартовую клетку. Для воздуха (0) верни 0.',
    signature:'int Width(const char* row, int i)',
    start:"return row[i] == '0' ? 0 : 1;",
    solution:"if (row[i] == '0') return 0;\nint w = 1;\nwhile (i + w < 8 && row[i + w] == row[i]) ++w;\nreturn w;",
    hint:"Материалы записаны символами. Сравнивай с '0' и проверяй правую границу перед чтением row[i + w].",
    tests:[['Пусто','"03334444", 0',0],['Смена материала','"03334444", 1',3],['До края','"03334444", 4',4],
      ['Разрыв','"11011111", 0',2],['Последний столбец','"33333333", 7',1]]
  },
  frustum:{
    title:'Реши, можно ли пропустить чанк',
    task:'Шесть аргументов показывают, сколько из восьми углов коробки осталось снаружи каждой плоскости. Верни true, если можно безопасно пропустить весь чанк.',
    signature:'bool Reject(int l, int r, int b, int t, int farCount, int nearCount)',
    start:'return l + r + b + t + farCount + nearCount >= 8;',
    solution:'return l == 8 || r == 8 || b == 8 || t == 8 || farCount == 8 || nearCount == 8;',
    hint:'Нужны все восемь углов за одной плоскостью. Один угол может попасть в несколько счётчиков.',
    tests:[['Внутри','0,0,0,0,0,0',false],['Слева','8,0,0,0,0,0',true],['Пересечение','4,4,0,0,0,0',false],
      ['Слишком далеко','0,0,0,0,8,0',true],['За камерой','4,4,4,4,0,8',true],['Сверху','0,1,0,8,0,0',true]]
  },
  terms:{
    title:'Выбери представление ресурса',
    task:'Свяжи термины из словаря с операциями. Для записи цвета (Draw) верни RTV, для чтения текстуры (Sample) — SRV, для проверки глубины (DepthTest) — DSV.',
    preamble:'enum Operation { Draw, Sample, DepthTest };\nenum View { RTV, SRV, DSV };',
    signature:'View ChooseView(Operation op)',
    start:'return RTV;',
    solution:'if (op == Sample) return SRV;\nif (op == DepthTest) return DSV;\nreturn RTV;',
    hint:'Сравни op с элементами перечисления Operation. DSV расшифровывается как Depth Stencil View.',
    names:['RTV','SRV','DSV'],
    tests:[['Цель цвета','Draw',0],['Чтение в шейдере','Sample',1],['Буфер глубины','DepthTest',2]]
  },
  test:{
    title:'Выбери действие для следующего кадра',
    task:'Свёрнутое окно пропускает кадр (Skip). Для видимого окна дождись отметки GPU (Wait), прежде чем трогать занятые ресурсы. Когда они свободны, при изменении размера верни Resize, иначе Draw.',
    preamble:'enum Action { Skip, Wait, Resize, Draw };',
    signature:'Action NextFrame(bool minimized, bool resized,\n                 int completed, int target)',
    start:'if (resized) return Resize;\nreturn Draw;',
    solution:'if (minimized) return Skip;\nif (completed < target) return Wait;\nreturn resized ? Resize : Draw;',
    hint:'Порядок проверок важен. Сначала проверь видимость окна, затем fence. Только после этого выбирай между сменой размера и рисованием.',
    names:['Skip','Wait','Resize','Draw'],
    tests:[['Окно свёрнуто','true, true, 7, 8',0],['Старый буфер занят','false, true, 7, 8',1],
      ['Аллокатор занят','false, false, 5, 6',1],['Можно менять размер','false, true, 8, 8',2],['Обычный кадр','false, false, 9, 8',3]]
  }
}

export function sourceFor(exercise:Exercise,body=exercise.start){
  return (exercise.preamble?exercise.preamble+'\n\n':'')+exercise.signature+' {\n    '+body.replaceAll('\n','\n    ')+'\n}'
}

export function testProgram(exercise:Exercise,source:string){
  const name=exercise.signature.split('(')[0].split(' ').at(-1)
  const calls=exercise.tests.map(([,args])=>
    '    fprintf(stderr, "\\n@check %.17g\\n", double('+name+'('+args+')));')
  return source+'\n#line 1 "checks.cpp"\n#include <stdio.h>\nint main() {\n'+calls.join('\n')+'\n}\n'
}

export function matches(value:number,expected:number|boolean){
  return Math.abs(value-Number(expected))<1e-6
}

export function formatValue(exercise:Exercise,value:number|boolean){
  if(typeof value==='boolean')return String(value)
  if(exercise.names?.[value])return exercise.names[value]
  if(typeof exercise.tests[0][2]==='boolean'&&(value===0||value===1))return String(!!value)
  return String(+value.toPrecision(8))
}
