import {range} from './model'

// A single 160 × 90 scene for the colour layer, window buffers and display.
function Tree({x,y,scale}:{x:number,y:number,scale:number}){
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M-2 0V-16H3V0" fill="#844a2e"/>
    <path d="M-9-6V-12H-6V-18H-4V-23H-2V-28H2V-23H4V-18H6V-12H9V-6Z" fill="#157264"/>
    <path d="M-9-9V-12H-6V-18H-4V-23H-2V-28H1V-20H3V-16H0V-13H-4V-9Z" fill="#36b858"/>
    <path d="M-7-13V-16H-5V-20H-3V-24H-1V-18H-3V-13Z" fill="#89dc4c"/>
    <path d="M-9-6H9V-9H4V-11H1V-9H-3V-8H-9Z" fill="#115653"/>
  </g>
}

export function Landscape({frame=1}:{frame?:number}){
  const pos=(frame-1)%6
  const x=45+Math.min(pos,6-pos)*22
  return <svg viewBox="0 0 160 90" aria-hidden="true">
    <g shapeRendering="crispEdges">
      <g className="sg-sky">
        <path d="M0 0H160V90H0Z" fill="#68c5fc"/>
        <path d="M0 19H160V55H0Z" fill="#8edaff"/>
        <path d="M0 31H160V55H0Z" fill="#b8efff"/>
        <path d="M10 19V15H16V10H28V13H34V16H40V19ZM82 13V9H90V6H101V10H109V13Z" fill="white"/>
        <path d="M125 9H137V12H140V24H137V27H125V24H122V12H125Z" fill="#ffef9d"/>
      </g>
      <g className="sg-peaks">
        <path d="M0 46H10V38H20V32H30V24H42V30H50V35H59V41H70V34H77V27H84V20H96V26H104V34H113V42H124V37H134V33H150V39H160V65H0Z" fill="#5e96cd"/>
        <path d="M30 24H42V30H50V35H38V31H34V36H20V32H30ZM77 27H84V20H96V26H104V34H93V29H89V33H83V38H70V34H77Z" fill="#eaffff"/>
      </g>
      <g className="sg-hills">
        <path d="M0 38H24V44H40V49H62V55H84V50H103V44H117V48H127V42H143V36H160V70H0Z" fill="#249f86"/>
      </g>
      <g className="sg-water">
        <path d="M0 56H160V90H0Z" fill="#0c91dd"/>
        <path d="M0 56H160V61H0ZM66 65H97V67H66ZM89 73H120V75H89ZM48 80H74V83H48ZM102 87H132V89H102Z" fill="#48dcfb"/>
      </g>
      <g className="sg-coast">
        <path d="M0 49H32V54H50V60H65V65H49V70H32V78H14V89H0ZM160 45H128V52H116V56H107V62H127V68H142V77H160Z" fill="#9d593c"/>
        <path d="M0 46H32V51H50V57H65V61H46V57H28V53H0ZM160 43H128V48H116V53H107V58H126V54H142V50H160Z" fill="#8cde39"/>
        <path d="M0 55H26V59H17V63H0ZM34 60H45V64H34ZM145 54H160V60H145ZM132 58H141V62H132Z" fill="#bf7a46"/>
      </g>
      <g className="sg-ground">
        <path d="M0 65H20V71H36V78H57V84H70V90H0ZM160 66H144V73H130V80H118V90H160Z" fill="#228444"/>
        <path d="M0 63H20V69H36V76H57V82H70V86H54V82H30V76H14V71H0ZM160 65H144V72H130V78H118V84H137V79H149V73H160Z" fill="#9be333"/>
      </g>
      <g className="sg-trees">
        <Tree x={15} y={49} scale={1.4}/><Tree x={36} y={54} scale={.82}/>
        <Tree x={144} y={47} scale={1.15}/><Tree x={125} y={53} scale={.68}/>
      </g>
      <g className="sg-near">
        <Tree x={12} y={75} scale={1.05}/><Tree x={151} y={80} scale={1.25}/>
      </g>
    </g>
    <g className="sg-cube" transform={`translate(${x} 49)`}>
      <path d="M-10 15L0 12L10 15L0 18Z" fill="#004aa9" opacity=".58"/>
      <path d="M-10 -6L0 -11L10 -6L0 -1Z" fill="#ffdc68"/>
      <path d="M-10 -6L0 -1V11L-10 6Z" fill="#ff8c17"/>
      <path d="M10 -6L0 -1V11L10 6Z" fill="#cf4813"/>
    </g>
  </svg>
}

export function Monitor({frame=1}:{frame?:number}){
  return <svg viewBox="0 0 220 160" aria-hidden="true">
    <ellipse cx="110" cy="145" rx="66" ry="7" fill="#6080ae" opacity=".16"/>
    <path d="M96 115H124L127 137L147 141V146H73V141L93 137Z" fill="#516785"/>
    <path d="M96 115H124L126 130H94Z" fill="#314460"/>
    <path d="M93 137H127L147 141H73Z" fill="#9db0c9"/>
    <rect x="14" y="12" width="192" height="114" rx="8" fill="#12203a"/>
    <rect x="14" y="10" width="192" height="112" rx="8" fill="#324867"/>
    <rect x="18" y="14" width="184" height="104" rx="4" fill="#172642"/>
    <svg x="22" y="16" width="176" height="99"><Landscape frame={frame}/></svg>
    <circle cx="191" cy="120" r="1.7" fill="#54facc"/>
  </svg>
}

export function Processor(){
  return <svg viewBox="0 0 220 160" aria-hidden="true">
    <defs>
      <linearGradient id="sgMetal" x2=".8" y2="1">
        <stop stopColor="#ffffff"/><stop offset=".45" stopColor="#b6d2fb"/><stop offset=".7" stopColor="#f3faff"/><stop offset="1" stopColor="#8fa9ce"/>
      </linearGradient>
      <linearGradient id="sgChip" x2="1" y2="1">
        <stop stopColor="#4bc4ff"/><stop offset=".48" stopColor="#237aff"/><stop offset="1" stopColor="#163ccd"/>
      </linearGradient>
    </defs>
    <ellipse cx="110" cy="130" rx="78" ry="13" fill="#6080ae" opacity=".14"/>
    {[1,-1].map(side=><g key={side} transform={`translate(110 0) scale(${side} 1)`}>
      {range(12).map(i=><path key={i} d={`M${4+i*6.8} ${124-i*3.65}v12`} stroke="#e89c29" style={{strokeWidth:4}} strokeLinecap="round"/>)}
      <path d="M0 135L86 89V77L0 123Z" fill={side===1?'#193461':'#2d528a'}/>
      <path d="M0 120L70 83V67L0 104Z" fill={side===1?'#5c82b6':'#91b1da'}/>
    </g>)}
    <path d="M24 77L110 31L196 77L110 123Z" fill="#23467c"/>
    <path d="M24 77L110 31L196 77L110 123Z" fill="none" stroke="#4072b6"/>
    <path d="M40 77V59L110 96L180 59V77L110 114Z" fill="#6589bb"/>
    <path d="M40 60L110 97V114L40 77Z" fill="#9cbbe2"/>
    <path d="M40 59L110 22L180 59L110 96Z" fill="url(#sgMetal)" stroke="white" strokeLinejoin="round"/>
    <path d="M51 58L110 27L169 58V64L110 95L51 64Z" fill="#2459c0"/>
    <path d="M51 58L110 27L169 58L110 89Z" fill="url(#sgChip)" stroke="#82ddff"/>
    <text transform="matrix(1 .525 -1 .525 110 58)" y="8" fontWeight="800" textAnchor="middle" fill="white" fontSize="24">CPU</text>
  </svg>
}

function Fan({cx}:{cx:number}){
  return <g transform={`translate(${cx} 76)`}>
    <circle r="38" fill="#0a1730" stroke="#677fa7"/>
    {range(11).map(i=><g key={i} transform={`rotate(${i*360/11})`}>
      <path d="M-4-10Q-13-24-9-34Q-3-36 6-34Q-6-27 4-10Z" fill="#506684"/>
      <path d="M-9-34Q-11-23-4-10L-1-12Q-8-27-4-35Z" fill="#8499b4"/>
    </g>)}
    <circle r="13" fill="#193158" stroke="#71a4ec"/>
    <path d="M-6-3L0-6L6-3V4L0 7L-6 4Z" fill="var(--gpu-accent,#2c82f7)"/>
    <path d="M-6-3L0 0L6-3L0-6Z" fill="#a2e4ff"/>
    <path d="M0 0L6-3V4L0 7Z" fill="#1354d5"/>
  </g>
}

export function GraphicsCard(){
  return <svg viewBox="0 0 220 160" aria-hidden="true">
    <ellipse cx="110" cy="136" rx="88" ry="10" fill="#6080ae" opacity=".14"/>
    <g transform="translate(-2 17) skewY(-8)">
      <path d="M25 35V20H185L210 31V106L195 117H24Z" fill="#19335a"/>
      <path d="M12 30L25 20H188L210 31L196 37H23Z" fill="#607ea6"/>
      {range(21).map(i=><path key={i} d={`M${42+i*6.5} 23l8 5`} stroke="#253b60"/>)}
      <path d="M10 26H24V123H20V136H14V34H5V26Z" fill="#8dabc9"/>
      <path d="M29 36H177L197 50V109L187 120H29Z" fill="#134d71"/>
      <path d="M44 120H62V130H44ZM66 120H145V130H66Z" fill="#f3b536"/>
      {range(15).map(i=><path key={i} d={`M${69+i*5} 122v8`} stroke="#ffdc7f"/>)}
      <path d="M21 31H182L199 45V103L185 117H32L21 106Z" fill="#263d64" stroke="#152f55" strokeLinejoin="round"/>
      <path d="M21 32H72L55 43H33L21 58ZM199 98L183 116H144L162 105H181L199 85ZM85 32H137L110 53Z" fill="var(--gpu-accent,#2485ff)"/>
      <path d="M21 32H72L62 38H23ZM199 98L183 116H144L151 111H181Z" fill="var(--gpu-light,#57d4ff)"/>
      <path d="M92 116L111 98L130 116Z" fill="#526f95"/>
      <Fan cx={66}/><Fan cx={154}/>
    </g>
  </svg>
}

export function BufferLayers(){
  return <svg viewBox="0 0 220 160" aria-hidden="true">
    <ellipse cx="110" cy="140" rx="78" ry="9" fill="#6080ae" opacity=".14"/>
    <g transform="matrix(.92 .16 -.38 .79 56 10)">
      <rect x="-5" y="35" width="170" height="100" rx="5" fill="#263f77"/>
      <rect x="-5" y="29" width="170" height="100" rx="5" fill="#6381bf" stroke="#a8c3f1"/>
      {range(17).map(i=><path key={i} d={`M${i*10} 32V128`} stroke="#a8c3f1"/>)}
      <path d="M-4 108H164M-4 118H164" stroke="#a8c3f1"/>
      <rect x="-5" y="1" width="170" height="100" rx="5" fill="#1164c6"/>
      <rect x="-5" y="-5" width="170" height="100" rx="5" fill="#e9faff" stroke="#3593eb"/>
      <svg width="160" height="90"><Landscape/></svg>
      <g stroke="white" opacity=".29" style={{strokeWidth:1}}>
        {range(15).map(i=><path key={i} d={`M${10+i*10} 0v90`}/>)}
        {range(8).map(i=><path key={i} d={`M0 ${10+i*10}h160`}/>)}
      </g>
    </g>
  </svg>
}
