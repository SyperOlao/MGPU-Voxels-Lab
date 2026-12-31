import {type cameraView,columns,near,rows,views} from './cpuRenderModel'

function Pine({x,y,size=1}:{x:number,y:number,size?:number}){
  return <g transform={`translate(${x} ${y}) scale(${size})`}>
    <path d="M-12 -4H12V2H-12Z" fill="#326633" opacity=".45"/>
    <path d="M-3 0V-14H4V0" fill="#875031"/>
    <path d="M-15 -7V-14H-11V-21H-7V-28H-4V-36H4V-28H8V-21H12V-14H16V-7Z" fill="#125d55"/>
    <path d="M-15 -11V-14H-11V-21H-7V-28H-4V-36H4V-28H8V-21H-1V-16H5V-11Z" fill="#1e9951"/>
    <path d="M-11 -18V-21H-7V-28H-4V-36H4V-30H0V-23H-4V-18Z" fill="#80d73d"/>
  </g>
}

function Rock({x,y,size=1}:{x:number,y:number,size?:number}){
  return <g transform={`translate(${x} ${y}) scale(${size})`}>
    <path d="M-18 0H19V3H-18Z" fill="#4a6736" opacity=".55"/>
    <path d="M-16 0V-20H-7V-32H11V-15H17V0Z" fill="#6c8099"/>
    <path d="M-16 0V-20H-7V-32H4V-12H-2V0Z" fill="#a0b1c0"/>
    <path d="M-7 -32H11V-26H-7ZM-16 -20H-5V-15H-16ZM0 -15H17V-10H0Z" fill="#eaf4fc"/>
  </g>
}

function Tile({col,row}:{col:number,row:number}){
  const river=col===2
  return <>
    <rect width="84" height="58" fill={(row+col)%2?'#99ce50':'#a9dc5a'}/>
    <path d="M6 4H24V8H6ZM65 49H77V53H65ZM33 32H45V37H33ZM10 24H16V28H10ZM59 12H66V16H59Z" fill="#7fbf44"/>
    {river?<g transform={row===1?'translate(84 0) scale(-1 1)':undefined}>
      <path d="M24 0H72V20H62V38H55V58H9V38H16V20H24Z" fill="#ffda83"/>
      <path d="M29 0H67V20H57V38H50V58H14V38H21V20H29Z" fill="#18a7e6"/>
      <path d="M29 0H35V20H27V38H20V58H14V38H21V20H29ZM43 10H56V13H43ZM36 28H50V31H36ZM27 46H38V49H27Z" fill="#72e4fc"/>
    </g>:col===0||col===1&&row!==1?<g>
      <Pine x={32} y={31} size={.74}/><Pine x={57} y={46} size={col===0?1.12:.9}/>
    </g>:col===4||col===3&&row===0?<g>
      <Rock x={49} y={34} size={1.18}/><Rock x={66} y={45} size={.65}/>
    </g>:<>
      <Pine x={61} y={35} size={.9}/>
      <path d="M32 22h6v6h-6ZM43 36h5v5h-5Z" fill="#ff7c37"/>
      <path d="M36 15h5v5h-5ZM65 45h6v6h-6Z" fill="#fff5c3"/>
    </>}
  </>
}

export function CpuRenderMap({scene,view,choose}:{scene:ReturnType<typeof cameraView>,view:number,choose:(index:number)=>void}){
  const {label,angle}=views[view]
  const {left,right,chunks,visible,mode}=scene
  // The same ground-plane projection is used for the tiles and both rays.
  const x=230,y=18+(rows+near)*58
  const ray=(slope:number)=>[x+84*(rows+near+.16)*slope,y-58*(rows+near+.16)].join(',')
  const rays=`M${ray(left)}L${x},${y}L${ray(right)}`
  const direction=Math.atan(Math.tan(angle*Math.PI/180)*84/58)*180/Math.PI
  return <div className="cr-map">
    <svg viewBox="0 0 460 251" role="img" aria-label={`Камера. ${label}. В основной проход попадают чанки ${visible.join(', ')}.`}>
      <rect x="20" y={18+rows*58-4} width={columns*84} height="10" fill="#945a3d" rx="4"/>
      <rect x="20" y="18" width={columns*84} height={rows*58} fill="#e1ebfa"/>
      {chunks.map(({col,row,id,inView,missed,extra})=><g key={id} transform={`translate(${20+84*col} ${18+58*row})`}>
        <g className={inView?'':'cr-out'}><Tile col={col} row={row}/></g>
        <rect width="84" height="58" stroke="#fff" fill="none"/>
        {(inView||missed)&&<rect x="2" y="2" width="80" height="54" stroke={missed||extra?'#b64603':'#155bd5'} fill="none" style={{strokeWidth:missed||extra?3:2}}/>}
        {mode==='center'&&<circle cx="42" cy="29" r="4" fill="#13294d" stroke="white"/>}
      </g>)}
      <path d={rays} fill="#0b56d8" fillOpacity=".12" stroke="white" style={{strokeWidth:5}}/>
      <path d={rays} fill="none" stroke="#124dc8" strokeDasharray="6 4" style={{strokeWidth:2.5}}/>
      {chunks.map(({col,row,id,inView})=><g key={id} transform={`translate(${38+84*col} ${60+58*row})`}>
        <rect x="-13" y="-11" width="26" height="22" rx="6" fill={inView?'#174ebc':'#edf2f9'} stroke="white"/>
        <text y="5" textAnchor="middle" fill={inView?'white':'#50647e'} fontSize="15" fontWeight="700">{id}</text>
      </g>)}
      <g transform={`translate(${x} ${y}) rotate(${direction})`}>
        <circle r="19" fill="#194589" stroke="#fff" style={{strokeWidth:3}}/>
        <path d="M0 -12L10 9L0 5L-10 9Z" fill="white"/>
      </g>
    </svg>
    <div className="sg-choices" role="group" aria-label="Повернуть камеру">
      {views.map(({label},i)=><button key={label} aria-pressed={view===i} onClick={()=>choose(i)}>{label}</button>)}
    </div>
    <p aria-live="polite">CPU выбрал <b>{visible.length} из {chunks.length} чанков</b>.</p>
  </div>
}
