import {itinerary} from './itinerary.js'
const paths={
 full:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',
 down:'m5 9 7 7 7-7',tower:'M2 21h20M4 20V4h10v16m0-12h6v12M8 8h2m-2 4h2m-2 4h2',
 library:'M1.5 12q3-10 10-4t11-1m-21 9q4-9 11-4t10-1M4 12v5m4-7v5m4-4v5m4-3v5m4-5v4M2 20q4-3 10-1t10-1',
 gate:'M2 6H22V20H14V12H10V20H2ZM6 6V20M18 6V20M10 6v3h4V6M2 4H22',
 spin:'M20 8V4l-4 3m4-1c-4-5-13-4-16 2s1 13 8 13c5 0 8-3 9-8M12 8v7m-3-3h6',
 menu:'M12 2 21 6V21L12 17 3 21V6Zm0 0v15M3 6l5 2v10M16 5v13',
 compass:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM16.7 7.3l-3 6.4-6.4 3 3-6.4zM10.3 10.3l3.4 3.4',
 lens:'M3 7h4l2-3h6l2 3h4q1 0 1 1v10q0 2-2 2H4q-2 0-2-2V8q0-1 1-1ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm3-3h.1',
 books:'M12 21c-2-3-5-4-10-4V6c5 0 7 1 10 4 3-3 5-4 10-4v11c-5 0-8 1-10 4V10M5 3q4 0 7 3 3-3 7-3',
 field:'M2 9a10 4.5 0 1 1 20 0L20 17q-8 5-16 0Zm0 0q10 9 20 0M7 13l1 5m9-5-1 5m-4-4v5M6 8q5-4 12 0',
 home:'M3 21h18M5 20V5l14-2v17M8 8h2m4 0h2M8 12h2m4 0h2M8 16h2m4 0h2',
 design:'M2 21h20M4 20V9l8-6v6l8-4v15M4 15l8-6v11m0-5 8-5',
 hall:'M1 21h22M3 20V10h5v10m0-10V7h8v13m0-10h5v10M10 7V4h4v3m-2-3V2M6 13v4m6-7v7m6-4v4',
 college:'M1 9l11-6 11 6H1Zm2 3v6m6-6v6m6-6v6m6-6v6M1 21h22',
 waves:'M5 15V4h14v10m-11-8q4 4 8 0M8 10q4 4 8 0M2 17q3-3 7 0t7 0q2-2 6 0M2 21q3-3 7 0t7 0q2-2 6 0',
 food:'M2 11h20q-1 9-10 9T2 11Zm4 10h12M7 8q3-2 0-5m5 5q3-2 0-6m5 6q3-2 0-5',
 pku:'M3 20h18M5 19V5l14-2v16M5 9l14-2m-14 6 14-2M8 5v14m8-15v15M12 5v15',
 bridge:'M2 15h20M4 20v-9c6-11 10-11 16 0v9M8 6v9m4-11v11m4-9v9',
 play:'M7 4l13 8-13 8Z',pause:'M8 4v16m8-16v16',up:'M4 18l8-10 8 10M4 11l8-9 8 9',
 pin:'M12 22c-10-11-9-20 0-20s10 9 0 20ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 enter:'M10 4H4v16h6m-3-8h15m-5-5 5 5-5 5',close:'M5 5l14 14m0-14L5 19',
 more:'M9 5l7 7-7 7',info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 7v.5m-1 4h1V17m-1 0h2',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',eye:'M2 12q10-15 20 0-10 15-20 0Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z'
}
export function mark(key){
 if(key?.startsWith('place')){
   const [outer,inner]=itinerary[+key.slice(5)].mark
   return '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.74" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path fill="currentColor" fill-opacity=".12" d="'+outer+'"/><path stroke-width="1.35" d="'+inner+'"/></svg>'
 }
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.52" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(paths[key]||paths.home)+'"/></svg>'
}
