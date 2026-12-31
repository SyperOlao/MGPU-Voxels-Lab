import clear from '../examples/FirstFrame.cpp?raw'
import triangle from '../examples/FirstTriangle.cpp?raw'
import cube from '../examples/FirstCube.cpp?raw'
import texture from '../examples/FirstTexture.cpp?raw'
import light from '../examples/FirstLight.cpp?raw'
import camera from '../examples/FirstCamera.cpp?raw'
import {firstNotes,triangleNotes,cubeNotes} from './frameNotes'
import {textureNotes,lightNotes,cameraNotes} from './frameSceneNotes'
import {voxelChanges,voxelExamples,voxelSpans} from './frameVoxelLesson'
import {instanceNotes,chunkNotes,worldNotes} from './frameVoxelNotes'
import {streamChanges,streamExamples} from './frameStreamLesson'
import {streamNotes,streamSpans} from './frameStreamNotes'
import {createSurface,rasterize,surfaceHeight,surfaceWidth} from './frameRaster'
export {surfaceWidth,surfaceHeight} from './frameRaster'

export type ExampleLine={n:number,code:string,note:string,added:boolean}
export const examples=[
  {id:'clear',title:'Заливка',file:'FirstFrame.cpp',source:clear,
    intro:'Кликни по окну, чтобы сменить фон. Выбери любую строку кода или пройди от wWinMain до первого кадра.',
    stops:[['Старт',129],['Окно',139],['Устройство',48],['Заливка',115],['Показ',121],['Ожидание',125]]},
  {id:'triangle',title:'Треугольник',file:'FirstTriangle.cpp',source:triangle,
    intro:'Сохраняем заливку. Между ClearRenderTargetView и переходом в PRESENT вставляем настройку конвейера и вызов DrawInstanced.',
    stops:[['Вершины',76],['Загрузка',80],['Шейдеры',87],['PSO',119],['Цель',214],['Рисование',219]]},
  {id:'cube',title:'3D-куб',file:'FirstCube.cpp',source:cube,
    intro:'Вместо трёх точек берём восемь углов и 36 индексов. Добавляем перспективу и проверку глубины, чтобы дальние грани не перекрывали ближние.',
    stops:[['Углы',85],['Индексы',98],['Глубина',167],['Шейдер',115],['Матрица',283],['Рисование',285]]},
  {id:'texture',title:'Текстура',file:'FirstTexture.cpp',source:texture,
    intro:'Разверни рисунок на шесть граней. Включи режим UV, чтобы увидеть, как координаты растут вправо и вниз. Выбери ряд на образце ящика и найди его в коде.',
    stops:[['UV',100],['Рисунок',125],['Копирование',175],['SRV',194],['Выборка',211],['Повтор',240]]},
  {id:'light',title:'Освещение',file:'FirstLight.cpp',source:light,
    intro:'Замени фиксированную яркость граней направленным светом. Поверни источник, а затем убери фоновый свет и проследи, что происходит с гранью, отвёрнутой от источника.',
    stops:[['Нормали',105],['Поворот',223],['Ламберт',228],['Яркость',229],['Источник',417],['Передача',418]]},
  {id:'camera',title:'Камера',file:'FirstCamera.cpp',source:camera,
    intro:'Кликни в окно сцены. Лети на WASD и веди мышью с зажатой правой кнопкой, чтобы осмотреть куб. На сенсорном экране тяни пальцем и удерживай кнопки под сценой. R возвращает камеру.',
    stops:[['Глаз',30],['WASD',41],['Скорость',47],['Вид',50],['Мышь',78],['Время кадра',460]]},
  ...voxelExamples,...streamExamples
] as const

export const changes:readonly (readonly [number,string][])[]=[
  [],
  [
    [8,'Подключи d3dcompiler.h и cstring. Добавь d3dcompiler.lib в команду сборки. Окно и цикл сообщений оставь прежними.'],
    [49,'В Renderer добавь Vertex, буфер вершин и его представление. Подготовь метод Upload для копирования данных.'],
    [74,'В CreateGeometry запиши три точки и три цвета. Загрузить нужно всего 72 байта.'],
    [84,'В CreatePipeline задай два шейдера, корневую сигнатуру и PSO. Полям позиции и цвета в C++ должны соответствовать POSITION и COLOR в HLSL.'],
    [161,'Вызови CreateGeometry и CreatePipeline в конструкторе. Создавать эти объекты каждый кадр не нужно.'],
    [206,'Сразу после заливки установи viewport и прямоугольник отсечения. Привяжи цель цвета, сигнатуру, PSO и буфер вершин.'],
    [219,'Добавь DrawInstanced до обратного барьера. Закрытие списка, отправку, Present и ожидание fence сохрани без изменений.']
  ],
  [
    [10,'Подключи DirectXMath и часы. В Renderer добавь ресурсы для индексов и глубины.'],
    [85,'Замени три точки на восемь углов куба. Оставь прежний формат Vertex.'],
    [97,'Добавь 36 индексов. После каждой тройки получится треугольник, после каждых шести индексов — квадратная грань.'],
    [111,'В вершинном шейдере умножь позицию на матрицу. В пиксельном используй номер треугольника, чтобы различать грани по яркости.'],
    [137,'Зарезервируй 16 чисел для матрицы в корневой сигнатуре. Номер регистра должен совпадать с b0 в HLSL.'],
    [166,'Включи проверку глубины LESS в PSO. Добавь кучу DSV в конструкторе.'],
    [220,'В CreateViews создай текстуру глубины по размеру буфера цвета. Тогда при смене размера окна обновятся обе цели.'],
    [268,'Передай DSV вместе с RTV, привяжи индексы и очисти глубину до 1.'],
    [277,'На каждом кадре вычисли поворот, вид и проекцию. Передай их произведение в шейдер.'],
    [285,'Замени DrawInstanced на DrawIndexedInstanced. Теперь первый аргумент — число индексов, а не число уникальных вершин.']
  ],
  [
    [56,'Замени RGB на два float для UV. Для каждого угла храни положение на кубе и точку на рисунке.'],
    [100,'Назначь каждой грани свой квадрат UV. Получатся 24 вершины с прежними 36 индексами.'],
    [125,'Подготовь рисунок из палитры и строк. Если берёшь картинку из файла, на этом шаге декодируй её в RGBA.'],
    [155,'Создай Texture2D в COPY_DEST и подготовь буфер UPLOAD. При заполнении строк учитывай RowPitch.'],
    [175,'Скопируй данные, переведи текстуру в PIXEL_SHADER_RESOURCE и дождись завершения копирования.'],
    [194,'Запиши SRV в видимую шейдерам кучу. Вызови CreateTexture в конструкторе после создания fence.'],
    [211,'Передай UV через VS и прочитай цвет в PS с помощью Sample. Проверь соответствие TEXCOORD полям Vertex.'],
    [228,'Добавь таблицу t0 и статический сэмплер s0 в корневую сигнатуру. Для повторов выдели ещё одно число в b0.'],
    [377,'В Draw привяжи кучу и таблицу. Перед рисованием передай число повторов и проверь результат клавишей T.']
  ],
  [
    [60,'Добавь нормаль в Vertex. Теперь одна запись занимает 32 байта.'],
    [118,'Каждой четвёрке вершин дай нормаль соответствующей грани. Так получатся плоские стенки с чёткими рёбрами.'],
    [209,'Расширь b0. Кроме mvp и tiles понадобятся матрица модели, направление к источнику и фоновый свет.'],
    [223,'В VS поверни нормаль вместе с моделью. Освещение будем считать в мировых координатах.'],
    [228,'В PS замени яркость по номеру грани на скалярное произведение. Добавь фоновую составляющую и умножь цвет текстуры на результат.'],
    [250,'Выдели 37 констант для обеих стадий. Опиши NORMAL в InputLayout и обнови число атрибутов в PSO.'],
    [417,'Передай новые параметры в том же порядке, что и в b0. Стрелками ← и → меняй угол света в приложении.']
  ],
  [
    [30,'Задай стартовое положение глаза и два угла. В начале взгляд направлен в центр куба вдоль +Z.'],
    [38,'Вычисли направление взгляда и вектор вправо. Для свободного полёта учитывай наклон даже при движении вперёд.'],
    [47,'Сложи направления WASD. Нормализуй вектор перед умножением на скорость и время кадра.'],
    [50,'Построй матрицу вида по новым координатам и направлению взгляда.'],
    [58,'Запоминай состояния клавиш в WndProc. Сбрасывай их при потере фокуса, чтобы движение не продолжалось само.'],
    [73,'Захвати мышь при нажатии ПКМ. Используй разницу двух позиций, ограничь наклон и отпусти захват при отпускании кнопки.'],
    [464,'В Draw измерь время с прошлого кадра, останови вращение модели и получи view из Camera. Шейдеры остаются прежними.']
  ],
  ...voxelChanges,...streamChanges
]
export const framePath=(index:number)=>'#engine/first-frame'+(index?'/'+examples[index].id:'')
export const exampleIndex=(path:string)=>Math.max(0,examples.findIndex(e=>e.id===path.split('/')[1]))

// Source spans copied verbatim from the previous example. Each triple gives
// first and last line in this file and the matching start in the previous one.
type Span=[number,number,number]
const spans: Span[][]=[
  [],
  [[1,1,1],[3,7,3],[10,48,8],[136,160,47],[163,206,72],[221,243,116],[245,275,140]],
  [[1,1,1],[3,9,3],[12,55,10],[64,84,55],[93,95,79],[107,110,82],[112,114,86],
   [116,118,90],[122,136,95],[143,165,110],[170,196,133],[201,219,160],[233,267,179],
   [269,272,215],[287,309,221],[311,341,245]],
  [[1,1,1],[3,11,3],[13,21,12],[23,25,21],[29,55,24],[59,90,52],
   [113,114,94],[115,118,105],[197,198,109],[204,205,114],[208,210,118],[213,227,122],[247,253,143],[255,312,151],[314,374,209],[378,392,270],[394,418,285],[420,450,311]],
  [[1,1,1],[3,12,3],[14,23,13],[25,29,23],[32,59,28],[61,104,57],
   [110,117,101],[119,208,109],[216,217,200],[220,222,204],[224,225,207],[230,249,211],[252,272,233],[275,279,255],[281,412,261],[420,444,394],[446,476,420]],
  [[1,1,1],[4,4,3],[7,27,4],[54,57,25],[60,63,29],[87,126,33],
   [128,458,74],[463,463,407],[465,500,409],[502,532,446]],
  ...voxelSpans,...streamSpans
]

function annotated(index:number,previous:ExampleLine[]):ExampleLine[]{
  const notes=[firstNotes,triangleNotes,cubeNotes,textureNotes,lightNotes,cameraNotes,instanceNotes,chunkNotes,worldNotes,...streamNotes][index]
  return examples[index].source.trimEnd().split(/\r?\n/).map((code,i)=>{
    const n=i+1
    const span=spans[index].find(([first,last])=>n>=first&&n<=last)
    const old=span&&previous[span[2]+n-span[0]-1]
    let note=notes[n]??(old?.code===code?old.note:'')
    if(code.includes('MessageBoxW('))note='В заголовке окна ошибки видно имя программы '+examples[index].file.slice(0,-4)+'. В тексте сообщения ищи код HRESULT.'
    if(index===2&&n>=85&&n<=92)note='Угол '+(n-85)+' лежит '+(n<=88?'на передней':'на задней')+' грани исходного куба. Первая тройка задаёт положение до поворота, вторая — цвет. Индексы могут использовать этот угол несколько раз.'
    if(index===2&&n>=98&&n<=103)note='Грань '+code.split('//')[1].trim()+'. Первые три индекса дают один треугольник, следующие три — второй. Вместе они закрывают квадрат. В модели для этой строки показаны первые '+((n-97)*2)+' из 12 треугольников.'
    return {n,code,note,added:index>0&&!!code.trim()&&code!==old?.code}
  })
}
export const frameFiles:ExampleLine[][]=[]
examples.forEach((_,i)=>frameFiles.push(annotated(i,frameFiles[i-1]??[])))

// Selected calls for a typical first frame, then a click and normal shutdown.
// The program can receive more messages during window creation.
export const firstRun=[
  129,130,131,132,133,134,135,137,138,139,140,141,142,144,145,
  47,48,49,50,51,54,55,56,57,58,59,60,61,62,63,64,65,67,68,69,70,71,
  79,80,81,82,83,84,85,86,87,88,73,74,75,76,77,
  146,147,148,149,155,156,160,107,108,109,110,112,113,114,
  97,98,99,100,101,102,103,104,105,115,116,117,119,120,121,124,125,126,
  151,152,18,19,20,21,22,31,27,28,29,150,169
]

export function sections(lines:ExampleLine[]){
  const entries:[number,string][]=[[1,'Сборка и заголовки']]
  for(const {n,code} of lines){
    if(code.includes('const char shader[]')){entries.push([n,'Шейдеры HLSL']);continue}
    if(code.includes('auto compile =')){entries.push([n,'Компиляция и PSO']);continue}
    if(code.startsWith('struct Pixel'))continue
    const match=code.match(/^\s*(?:LRESULT CALLBACK |int WINAPI |void |explicit |struct |DirectX::XMMATRIX |static int |int |BYTE |Coord |bool )(\w+)\b(?=\s*[({])/)
    if(match)entries.push([n,code.startsWith('struct Renderer')?'Ресурсы Renderer':match[1]])
  }
  return entries
}

// Read the actual CPU arrays in the downloadable examples.
function array(source:string,name:string){
  const block=source.split(name+'[] = {')[1].split('};')[0].replace(/\/\/[^\n]*/g,'')
  return block.match(/-?\d+(?:\.\d+)?/g)!.map(Number)
}
const points=[[],array(triangle,'points'),array(cube,'points')]
export const cubeIndices=array(cube,'order')
export type Picture={stage:number,angle:number,shift:number,count:number,depth:boolean,warm:boolean,wire:boolean}
export const initialPicture:Picture={stage:0,angle:35,shift:0,count:12,depth:true,warm:false,wire:false}

export function previewFrame({stage,angle,shift,count,depth,warm,wire}:Picture){
  const width=surfaceWidth,height=surfaceHeight,surface=createSurface(warm)
  if(!stage)return surface.rgba
  const indices=stage===1?[0,1,2]:cubeIndices.slice(0,3*count)
  const yaw=angle*Math.PI/180,tilt=-24*Math.PI/180
  const f=1/Math.tan(25*Math.PI/180),data=points[stage]
  const vertices=Array.from({length:data.length/6},(_,i)=>{
    const [x,y,z,r,g,b]=data.slice(i*6,i*6+6)
    let nx=x+(i===0?shift:0),ny=y,w=1
    if(stage===2){
      const x1=x*Math.cos(yaw)+z*Math.sin(yaw),z1=z*Math.cos(yaw)-x*Math.sin(yaw)
      w=y*Math.sin(tilt)+z1*Math.cos(tilt)+5
      nx=x1*f*height/width/w
      ny=(y*Math.cos(tilt)-z1*Math.sin(tilt))*f/w
    }
    return {x:(nx+1)*width/2,y:(1-ny)*height/2,w,attr:[r,g,b]}
  })
  // All vertices stay inside the frustum. 1/w is linear on the screen.
  for(let j=0;j<indices.length;j+=3){
    const a=vertices[indices[j]],b=vertices[indices[j+1]],c=vertices[indices[j+2]]
    const shade=stage===1?1:j<12?.90:j<24?1:.62
    rasterize(surface,a,b,c,shade,depth,wire)
  }
  return surface.rgba
}
