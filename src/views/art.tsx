import { range, type Subject } from '../core/model'

export function Mark() {
  return (
    <svg viewBox="0 0 44 44" width="38" height="38" aria-hidden="true">
      <rect x="1" y="1" width="42" height="42" rx="13" fill="#305ff1" />
      <path d="M9 12.5Q15.8 11.5 20.8 15V33Q15.8 29.6 9 30.4Z" fill="white" />
      <path d="M23.3 15Q29 11 35 12.5V30.5Q29 29.6 23.3 33Z" fill="#c8dbff" />
      <path
        d="m14 19 3.8 2.7m-3.8 2 3.8 2.7M27 21l4-2"
        stroke="#305ff1"
        stroke-width="2.3"
        stroke-linecap="round"
      />
    </svg>
  )
}

export function DeskArt({ subject }: { subject: Subject }) {
  const embedded = subject === 'embedded'
  return (
    <svg class="desk-art" aria-hidden="true" viewBox="0 0 420 249" fill="none">
      <defs>
        <linearGradient id="a-case" x1=".1" x2=".9" y2="1">
          <stop stop-color="#dbe8ff" />
          <stop offset="1" stop-color="#799bfb" />
        </linearGradient>
        <linearGradient id="a-blue" x1="0" x2="1" y2="1">
          <stop stop-color="#568cff" />
          <stop offset="1" stop-color="#284cdf" />
        </linearGradient>
        <linearGradient id="a-mint" x1=".1" x2=".9" y2="1">
          <stop stop-color="#36d3ac" />
          <stop offset="1" stop-color="#109e7f" />
        </linearGradient>
        <linearGradient id="a-orange" x1="0" x2=".4" y2="1">
          <stop stop-color="#ffb468" />
          <stop offset="1" stop-color="#f07041" />
        </linearGradient>
        <linearGradient id="a-card" x1=".5" x2=".9" y2="1">
          <stop stop-color="#fff" />
          <stop offset="1" stop-color="#dfedff" />
        </linearGradient>
        <linearGradient id="a-slate" x1="0" x2="1" y2="1">
          <stop stop-color="#415377" />
          <stop offset="1" stop-color="#172647" />
        </linearGradient>
        <filter id="a-shadow" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <filter id="a-soft" x="-60%" y="-60%" width="220%" height="220%">
          <feDropShadow dx="1" dy="6" stdDeviation="5" flood-color="#2c56b0" flood-opacity=".22" />
        </filter>
      </defs>
      <path d="M14 161 223 89l184 67-212 79Z" fill="#cadbff" opacity=".55" />
      <g stroke="#f9fcff" stroke-width="1.4" opacity=".9">
        {range(10).map((i) => (
          <path d={`M${13 + i * 24} ${161 - i * 8.3}l187 69`} />
        ))}
        {range(9).map((i) => (
          <path d={`M${13 + i * 23} ${161 + i * 8.6}l211 -73`} />
        ))}
      </g>
      <ellipse
        cx="225"
        cy="185"
        rx="137"
        ry="28"
        fill="#4778e8"
        opacity=".28"
        filter="url(#a-shadow)"
        transform="rotate(-7 225 185)"
      />
      <g stroke="#6a98fd" stroke-width="2" stroke-linecap="round">
        <path d="M92 37v14m-7-7h14M370 110v9m-4.5-4.5h9M58 135v9m-4-4.5h8M300 23v8m-4-4h8" />
      </g>
      <circle cx="125" cy="24" r="3" fill="#8baafc" />
      <circle cx="387" cy="144" r="3.3" fill="#6dd4c6" />
      <path
        d="M46 95c-17-41 95-69 171-66 94 5 143 31 154 82"
        stroke="#fff"
        stroke-dasharray="5 6"
        stroke-width="1.7"
      />
      <g transform="matrix(1,-.155,.16,.99,96,58)">
        <rect x="5" y="-1" width="188" height="131" rx="10" fill="#4970d9" />
        <rect width="190" height="130" rx="10" fill="url(#a-case)" stroke="#f9fdff" stroke-width="2" />
        <rect x="5" y="5" width="180" height="119" rx="6" fill={embedded ? '#172a58' : '#f9fcff'} />
        {embedded ? (
          <g>
            <rect x="13" y="13" width="164" height="13" rx="3" fill="#30457d" />
            {[0, 1, 2].map((i) => (
              <circle cx={21 + i * 7} cy="19.5" r="2" fill={['#ff936a', '#ffcd74', '#36d6b1'][i]} />
            ))}
            {range(8).map((i) => (
              <g transform={`translate(18 ${34 + i * 10})`}>
                <rect width="6" height="3" rx="1" fill="#597ab9" />
                <rect
                  x={12 + (i % 4) * 5}
                  width={[27, 22, 17][i % 3]}
                  height="3.8"
                  rx="1.8"
                  fill={['#90afff', '#69e4e8', '#ffbb7f'][i % 3]}
                />
                <rect
                  x={43 + (i % 4) * 5}
                  width={i % 3 === 2 ? 23 : 13}
                  height="3.8"
                  rx="1.8"
                  fill="#fff"
                  opacity=".8"
                />
              </g>
            ))}
            <path
              d="M105 54h9V36h18v18h18V36h19v18h10M105 85h13V69h15v16h19V69h19"
              stroke="#59efd3"
              stroke-width="2"
            />
            <rect x="106" y="100" width="68" height="8" fill="#4565aa" rx="4" />
            <rect x="106" y="100" width="48" height="8" fill="#69b3fd" rx="4" />
          </g>
        ) : (
          <g>
            <path d="M5 11Q5 5 11 5H179Q185 5 185 11V25H5Z" fill="url(#a-blue)" />
            {[0, 1, 2].map((i) => (
              <circle cx={16 + i * 7} cy="15" r="2.15" fill="#fff" opacity={1 - i * 0.19} />
            ))}
            <rect x="47" y="12" width="57" height="5" rx="2.5" fill="#adcfff" />
            <rect x="14" y="35" width="74" height="6" rx="3" fill="#7ca0fc" />
            <rect x="14" y="47" width="50" height="4" rx="2" fill="#dce9ff" />
            {range(5).map((i) => (
              <rect
                x={19 + i * 14}
                y={108 - [19, 31, 24, 42, 53][i]}
                width="9"
                height={[19, 31, 24, 42, 53][i]}
                rx="2"
                fill={i === 3 ? '#56d5bf' : 'url(#a-blue)'}
                opacity={i === 1 ? 0.64 : 1}
              />
            ))}
            <path d="M15 109H92" stroke="#b7cff7" stroke-width="2" />
            <path d="M106 46H174V109H106Z" fill="#eff5ff" />
            <path d="M106 46H174V57H106Z" fill="#91b5ff" />
            <path
              d="M106 57H174M106 70H174M106 83H174M106 96H174M128 46V109M151 46V109"
              stroke="white"
              stroke-width="2"
            />
            <path d="M106 70H128V83H106Z" fill="#70d8bf" />
            <path d="M129 84H150V95H129Z" stroke="#5788f2" stroke-width="1.4" />
          </g>
        )}
      </g>
      <path d="m114 185 190-30 60 26v7q-1 5-9 6l-185 32q-8 1-14-3l-41-30Z" fill="#6984dc" />
      <path
        d="m114 185 189-31 60 26q6 4-7 6l-184 33q-7 1-13-2Z"
        fill="url(#a-card)"
        stroke="#fff"
        stroke-width="2"
      />
      <g transform="matrix(1,-.17,1.65,.85,135,186)" fill="#82a2ec">
        {range(3).map((j) =>
          range(12).map((i) => (
            <rect x={i * 13} y={j * 6.3} width="11" height="4.6" rx="1" opacity={j === 1 ? 1 : 0.8} />
          )),
        )}
        <rect x="54" y="20.3" width="57" height="6" rx="1.7" fill="#c1d4f9" />
      </g>
      {embedded ? <Chip /> : <Docs />}
    </svg>
  )
}
function Docs() {
  return (
    <g filter="url(#a-soft)">
      <g transform="translate(59 65) rotate(-12)">
        <rect x="-3" y="3" width="56" height="66" rx="7" fill="#81a3f3" />
        <rect width="56" height="66" rx="7" fill="url(#a-card)" stroke="white" stroke-width="1.6" />
        <rect x="8" y="11" width="31" height="4.5" rx="2" fill="#4778f1" />
        {range(5).map((i) => (
          <rect x="9" y={23 + i * 7} width={i === 4 ? 26 : 39} height="3" fill="#9ebdfe" rx="1.5" />
        ))}
        <rect x="-12" y="26" width="31" height="31" rx="6" fill="url(#a-blue)" />
        <path
          d="m-5 36 4 12 4-12 4 12 4-12"
          stroke="white"
          stroke-linejoin="round"
          stroke-linecap="round"
          stroke-width="2.8"
        />
      </g>
      <g transform="translate(299 40) rotate(11)">
        <rect x="3" y="3" width="58" height="55" rx="8" fill="#e37955" />
        <rect width="59" height="55" rx="8" fill="url(#a-orange)" stroke="#ffcfb1" stroke-width="1.5" />
        <path d="M27 12a16 16 0 1 0 17 17H27Z" fill="white" />
        <path d="M31 10v15h15a15 15 0 0 0-15-15" fill="#ffdda9" />
      </g>
      <g transform="translate(289 126) rotate(-9)">
        <rect x="4" y="4" width="65" height="56" rx="8" fill="#109271" />
        <rect width="66" height="56" rx="8" fill="url(#a-mint)" stroke="#befff4" stroke-width="1.5" />
        <rect x="12" y="12" width="42" height="33" rx="3" stroke="white" stroke-width="2.6" />
        <path d="M13 23H54M13 34H54M26 13V45M40 13V45" stroke="white" stroke-width="2.3" />
        <path d="M13 13H53V22H13Z" fill="white" fill-opacity=".65" />
      </g>
    </g>
  )
}
function Chip() {
  return (
    <g filter="url(#a-soft)">
      <g transform="translate(53 80) rotate(-15)">
        <rect x="-2" y="4" width="65" height="57" rx="8" fill="#20418e" />
        <rect width="65" height="57" rx="8" fill="url(#a-blue)" />
        <path
          d="m22 19-11 10 11 10m21-20 11 10-11 10M37 15 28 43"
          stroke="#fff"
          stroke-width="4"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </g>
      <g transform="translate(279 106) skewY(-10) rotate(10)">
        <rect width="115" height="86" x="3" y="6" fill="#137b74" rx="9" />
        <rect width="115" height="86" fill="url(#a-mint)" stroke="#adf9eb" stroke-width="1.5" rx="9" />
        {range(2).map((j) =>
          range(6).map((i) => (
            <g>
              <path d={`M${40 + i * 6} 44v${(j ? 1 : -1) * 29}`} stroke="#fdd06c" stroke-width="3" />
              <path d={`M55 ${27 + i * 6}h${(j ? 1 : -1) * 29}`} stroke="#fdd06c" stroke-width="3" />
            </g>
          )),
        )}
        <rect x="31" y="18" width="49" height="49" rx="5" fill="#253352" />
        <rect x="35" y="20" width="41" height="41" fill="url(#a-slate)" rx="4" />
        <path d="M45 35h21M45 41h13M45 47h17" stroke="#8db6dc" stroke-width="2.4" stroke-linecap="round" />
        {range(6).map((i) => (
          <g>
            <circle cx="10" cy={15 + 11 * i} r="3.3" fill="#ffecb4" />
            <circle cx="104" cy={15 + 11 * i} r="3.3" fill="#ffecb4" />
          </g>
        ))}
        <rect x="44" y="72" width="23" height="10" rx="2" fill="#d9f3f6" />
        <rect x="85" y="6" width="10" height="5" fill="#ff9b59" rx="2" />
      </g>
      <circle cx="340" cy="57" r="22" fill="url(#a-orange)" />
      <path d="m343 40-14 19h10l-3 14 15-21h-10Z" fill="white" />
    </g>
  )
}
