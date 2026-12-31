import {useState} from 'react'
import {AppWindow,ArrowRight,ChevronRight,Code2,Copy,ExternalLink,ListOrdered,Minus,RotateCcw,Square,X} from 'lucide-react'
import {clientSize,initialWindow,windowEvent,windowLog,windowLogLimit,type WindowMessage} from './engineModel'
import {Explanation,Island} from './engineView'
import {HighlightedCode} from './codeHighlight'

function windowInfo(state:typeof initialWindow){
  const {event,maximized,x,y,ctrl}=state
  const [width,height]=clientSize(maximized)
  switch(event){
    case 'create':return {
      title:'CreateWindowW',
      text:'Через Win32 игра регистрирует класс окна и указывает свою функцию WndProc. Когда ты нажимаешь кнопку мыши или меняешь размер окна, Windows вызывает эту функцию и передаёт ей сообщение о событии.',
      code:`wc.lpfnWndProc = WndProc;
if (!RegisterClassW(&wc)) return 1;
HWND hwnd = CreateWindowW(
    wc.lpszClassName, L"MGPU-Voxels",
    WS_OVERLAPPEDWINDOW, 0, 0, w, h,
    nullptr, nullptr, instance, nullptr);
if (!hwnd) return 1;
ShowWindow(hwnd, SW_SHOW);`,
      note:'CreateWindowW возвращает HWND — идентификатор окна. По нему DXGI связывает буферы кадра с окном игры. Сцену видно в клиентской области. Здесь это 960 × 600 пикселей без рамки и заголовка.',
      link:'#engine/setup',action:'Как окно получает первый кадр'
    }
    case 'click':return {
      title:'WM_LBUTTONDOWN',
      text:'Левая кнопка нажата в точке ('+x+', '+y+'). Начало координат — левый верхний угол клиентской области. X растёт вправо, Y — вниз. У правого нижнего пикселя координаты ('+(width-1)+', '+(height-1)+').',
      code:`case WM_LBUTTONDOWN: {
    int x = GET_X_LPARAM(lParam);  // ${x}
    int y = GET_Y_LPARAM(lParam);  // ${y}
    bool throughWater =
        (wParam & MK_CONTROL) != 0;  // ${ctrl}
    return 0;
}`,
      note:'EditAt проводит луч через центр пикселя с учётом положения камеры. '+(ctrl?'В wParam есть флаг MK_CONTROL. Луч проходит сквозь воду и может попасть в блок на дне.':'Вода останавливает луч на поверхности. Щёлкни с зажатым Ctrl и проверь, как изменится wParam.'),
      link:'#architecture/click',action:'Проследить луч до блока'
    }
    case 'minimize':return {
      title:'WM_SIZE · SIZE_MINIMIZED',
      text:'Окно свёрнуто. Рисовать кадры сейчас незачем, а сообщения всё ещё нужны. Нажми «Восстановить MGPU-Voxels» и посмотри, с каким значением wParam придёт следующий WM_SIZE.',
      code:`case WM_SIZE:
    minimized = wParam == SIZE_MINIMIZED
        || LOWORD(lParam) == 0
        || HIWORD(lParam) == 0;
    resizePending = !minimized;
    return 0;`,
      note:'CanRender проверяет, свёрнуто ли окно и больше ли нуля ширина и высота. Пока окно свёрнуто, игра пропускает отрисовку, а главный цикл продолжает проверять очередь.',
      link:'#engine/loop',action:'Разобрать игровой цикл'
    }
    case 'maximize':
    case 'restore':return {
      title:'WM_SIZE · '+(maximized?'SIZE_MAXIMIZED':'SIZE_RESTORED'),
      text:(event==='maximize'?'Окно развёрнуто. ':'Окно восстановлено. ')+'Размер клиентской области теперь '+width+' × '+height+' пикселей. При щелчке lParam хранит координаты точки, а при WM_SIZE — ширину и высоту.',
      code:`case WM_SIZE: {
    int width  = LOWORD(lParam);  // ${width}
    int height = HIWORD(lParam);  // ${height}
    if (wParam != SIZE_MINIMIZED && width && height)
        RequestResize(width, height);
    return 0;
}`,
      note:'Для обоих размеров отношение ширины к высоте равно 1,6. Маяк сохраняет пропорции, но буферы кадра нужно подогнать под новое число пикселей. В OnResize это делает ResizeBuffers.',
      link:'#engine/resize',action:'Что изменится в узком окне'
    }
    case 'close':return {
      title:'WM_CLOSE → WM_DESTROY',
      text:'Крестик отправляет запрос на закрытие. В примере одно окно и выход уже подтверждён. DestroyWindow запускает уничтожение окна, а PostQuitMessage передаёт главному циклу просьбу завершиться.',
      code:`case WM_CLOSE:
    DestroyWindow(hwnd);
    return 0;
case WM_DESTROY:
    PostQuitMessage(0);
    return 0;`,
      note:'При WM_CLOSE игра сначала вызывает FlushSave. Если сохранить мир не удалось, игрок может отменить выход. В журнале показан успешный выход. Сравни три последних сообщения.',
      link:'#engine/exit',action:'Что делать, если мир не сохранился?'
    }
  }
}

export function Win32(){
  const [{state,log,selected},set]=useState(()=>({state:initialWindow,log:windowLog(initialWindow),selected:0}))
  const {mode,event,maximized,x,y}=state
  const [width,height]=clientSize(maximized)
  const closed=mode==='closed',hidden=closed||mode==='minimized'
  const toggle=maximized?'Вернуть прежний размер':'Развернуть окно'
  const info=windowInfo(state)
  function show(next:typeof initialWindow){
    const messages=windowLog(next,log)
    set({state:next,log:messages,selected:next.event==='create'?0:messages.length-1})
  }
  return <>
    <div className="eng-grid">
      <div className="eng-desktop">
        <div className="eng-workarea">
          {hidden?<button className="secondary" onClick={()=>show(windowEvent(state,closed?'create':'restore'))}>
            <AppWindow size={18}/>{closed?'Создать окно':'Восстановить MGPU-Voxels'}
          </button>:<div className="eng-window" data-max={maximized}>
            <div className="eng-titlebar">
              <img src="./favicon.svg" alt=""/>MGPU-Voxels
              <button title="Свернуть окно" aria-label="Свернуть окно" onClick={()=>show(windowEvent(state,'minimize'))}><Minus/></button>
              <button title={toggle} aria-label={toggle} onClick={()=>show(windowEvent(state,maximized?'restore':'maximize'))}>{maximized?<Copy/>:<Square/>}</button>
              <button title="Закрыть окно" aria-label="Закрыть окно" onClick={()=>show(windowEvent(state,'close'))}><X/></button>
            </div>
            <button className="eng-client" aria-label="Нажать в клиентской области окна" onClick={e=>{
              const rect=e.currentTarget.getBoundingClientRect()
              show(windowEvent(state,'click',e.detail?(e.clientX-rect.left)/rect.width:.5,e.detail?(e.clientY-rect.top)/rect.height:.5,e))
            }}>
              <Island/>
              {event==='click'&&<i className="eng-marker" style={{left:x/width*100+'%',top:y/height*100+'%'}}/>}
            </button>
          </div>}
        </div>
        <div className="eng-status">
          <span><AppWindow size={16}/>{closed?'Окно закрыто':hidden?'Окно свёрнуто':width+' × '+height+' пикселей'}</span>
          <b>{event==='click'?'X '+x+' · Y '+y:hidden?'Кадры остановлены':'Клиентская область'}</b>
        </div>
      </div>
      <div className="win-explanation">
        <Explanation title={info.title} code={info.code}>{info.text}</Explanation>
        <div className="eng-project">
          <b>В MGPU-Voxels</b>
          <p>{info.note}</p>
          <a className="textlink" href={info.link}>{info.action}<ArrowRight size={15}/></a>
        </div>
      </div>
    </div>
    <div className="eng-grid eng-log">
      <div>
        <div className="eng-heading">
          <h3><ListOrdered size={19}/>Журнал сообщений</h3>
          <button className="textlink" onClick={()=>show(initialWindow)}><RotateCcw size={14}/>Сначала</button>
        </div>
        <p>Журнал хранит последние {windowLogLimit} ключевых сообщений учебного окна. Выбери запись, чтобы разобрать её параметры.</p>
        <div className="eng-entries" role="group" aria-label="Сообщения учебного окна">
          {log.map(({name,label},i)=><button key={i} aria-pressed={i===selected} onClick={()=>set({state,log,selected:i})}>
            <code>{name}</code><span>{label}</span><ChevronRight size={15}/>
          </button>)}
        </div>
      </div>
      <MessageDetails message={log[selected]}/>
    </div>
    <WindowGuide/>
  </>
}

function MessageDetails({message}:{message:WindowMessage}){
  const {name,wParam,lParam,explanation}=message
  const page=(name==='WM_LBUTTONDOWN'?'inputdev/':'winmsg/')+name.toLowerCase().replace('_','-')
  return <div className="eng-message" aria-live="polite" aria-atomic="true">
    <div className="eng-heading">
      <h3>{name}</h3>
      <a className="textlink" href={'https://learn.microsoft.com/ru-ru/windows/win32/'+page} target="_blank" rel="noreferrer">Справка<ExternalLink size={13}/></a>
    </div>
    <dl>
      <dt>wParam</dt><dd>{wParam}</dd>
      <dt>lParam</dt><dd>{lParam}</dd>
    </dl>
    <p>{explanation}</p>
  </div>
}

function WindowGuide(){
  return <>
    <details><summary>Как щелчок попадает из очереди в игру</summary>
      <p>Win32 — набор функций Windows для приложений. При нажатии левой кнопки Windows помещает WM_LBUTTONDOWN в очередь потока, который создал окно. В игровом цикле PeekMessage с флагом PM_REMOVE забирает запись в структуру MSG.</p>
      <p>Поле hwnd указывает, какому окну адресовано сообщение. Поле message определяет, как читать wParam и lParam. Например, значение (480, 300) в lParam может обозначать точку в центре окна или размеры маленького окна. Отличить эти случаи помогают WM_LBUTTONDOWN и WM_SIZE.</p>
      <p>DispatchMessage вызывает оконную процедуру адресата. В MGPU-Voxels она называется MainWndProc и передаёт управление в SampleApp::MsgProc. Там игра читает координаты мыши и передаёт их вместе с размерами окна и камерой в EditAt.</p>
      <p>Когда очередь пуста, цикл переходит к Update и Draw. Если надолго занять этот поток расчётами, новые щелчки будут ждать, а окно перестанет отвечать. Некоторые сообщения Windows доставляет напрямую. Например, WM_CREATE приходит прямо во время создания окна.</p>
    </details>
    <details><summary>Как написать обработчик окна</summary>
      <p>В примере FirstFrame.cpp щелчок меняет цвет фона. Переменная warm живёт между вызовами WndProc. Первый щелчок меняет false на true, второй возвращает false. Когда придёт время рисовать, renderer.Draw(warm) прочитает последнее значение.</p>
      <div className="eng-code">
        <b><Code2 size={16}/>C++ · сокращённый обработчик для одного окна</b>
        <pre><HighlightedCode language="C++" code={`bool warm = false;

LRESULT CALLBACK WndProc(HWND hwnd, UINT message,
                         WPARAM wParam, LPARAM lParam) {
    switch (message) {
    case WM_LBUTTONDOWN:
        warm = !warm;
        return 0;
    case WM_DESTROY:
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcW(hwnd, message, wParam, lParam);
}`}/></pre>
      </div>
      <p>Для этих двух сообщений возврат 0 означает, что обработчик закончил работу. Остальные передай в DefWindowProcW. Например, при WM_CLOSE стандартная процедура вызовет DestroyWindow. Если безусловно возвращать 0, крестик перестанет закрывать окно.</p>
    </details>
    <details><summary>Как получить ровно 960 × 600 пикселей для игры</summary>
      <p>Параметры w и h в CreateWindowW задают габариты всего окна. Если передать 960 и 600 напрямую, часть места займут рамка и заголовок. В Window.cpp движок начинает с нужного прямоугольника для игры и вычисляет внешний размер с учётом стиля окна.</p>
      <div className="eng-code">
        <b><Code2 size={16}/>C++ · расчёт размеров перед CreateWindowW</b>
        <pre><HighlightedCode language="C++" code={`RECT rect{0, 0, 960, 600};
AdjustWindowRect(&rect, WS_OVERLAPPEDWINDOW, FALSE);
int w = rect.right - rect.left;
int h = rect.bottom - rect.top;`}/></pre>
      </div>
      <p>После создания проверь размеры через GetClientRect. Для области 960 × 600 правый нижний пиксель имеет координаты (959, 599). Щёлкни у правого нижнего края сцены и сравни результат с записью WM_SIZE в журнале.</p>
    </details>
  </>
}
