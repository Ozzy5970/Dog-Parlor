// Original little breed sketches. No network requests for client photos.
export default function Dog({breed='',large=false}:{breed?:string,large?:boolean}){
 const kind=/poodle|maltese|bichon/i.test(breed)?1:/retriev|lab/i.test(breed)?0:/spaniel|dach/i.test(breed)?3:/terrier|russell/i.test(breed)?2:4
 const fur=['#f4c17b','#fff7eb','#fff8eb','#bc7547','#59626a'][kind]
 const ear=['#d48a46','#e5c5a2','#ae693d','#81442d','#313745'][kind]
 const bg=['#ffefd5','#f7e2e5','#dff1e8','#eee4f5','#e0edf9'][kind]
 return <svg viewBox="0 0 80 80" aria-hidden="true" className={large?'brandDog':'dogPic'}>
 <circle cx="40" cy="40" r="39" fill={large?'none':bg}/>
 <g stroke="#392b29" strokeWidth={large?2.7:2.1} strokeLinejoin="round" strokeLinecap="round">
 <path fill={ear} d={kind===2||kind===4?'M20 42Q1 27 13 13Q22 9 35 25L52 23Q73 4 72 24L65 40Z':'M30 23Q12 15 7 46Q2 65 24 58H57Q80 66 72 41Q65 12 50 23Z'}/>
 <path fill={fur} d="M19 35Q17 17 40 17Q61 17 61 37L64 51Q64 67 41 68Q13 67 17 49Z"/>
 {kind===1&&<path fill={fur} d="M19 39Q8 36 15 26Q11 16 24 16Q26 5 38 11Q47 3 54 15Q68 12 66 25Q75 34 61 40Q55 33 47 34Q39 40 32 33Q22 33 19 39Z"/>}
 {kind===2&&<path d="M33 19Q39 45 26 46Q15 46 21 30Q22 20 33 19" fill={ear} stroke="none"/>}
 {kind===4&&<path fill="white" stroke="none" d="M40 18L33 44L25 52H56L46 41Z"/>}
 <path fill="#fff6e7" stroke="none" d="M24 53Q25 43 39 44Q55 43 56 55Q55 67 40 66Q24 65 24 53"/>
 <path fill="#f98783" d="M34 55V61Q40 70 46 61V55"/>
 <path fill="none" d="M29 53Q33 59 40 53Q47 59 51 53M40 52V49"/>
 <path fill="#312929" d="M35 47Q39 44 45 47Q45 50 40 51Q35 50 35 47Z"/>
 {[29,51].map(x=><g key={x}><ellipse cx={x} cy="41" rx="2" ry="2.8" fill="#302829"/><circle cx={x-.4} cy="40" r=".9" stroke="none" fill="white"/></g>)}
 </g></svg>
}
