// Brush silhouettes in four em squares. Broken tips and the small cuts are part of each stroke.
export const wordmark = `<svg viewBox="0 0 578 164" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs>
  <linearGradient id="leaf" x1=".15" y1="0" x2=".26" y2="1">
    <stop stop-color="#fff1bb"/><stop offset=".24" stop-color="#fff9df"/><stop offset=".53" stop-color="#ffdf92"/><stop offset=".82" stop-color="#e9ae50"/><stop offset="1" stop-color="#ffdf94"/>
  </linearGradient>
  <filter id="dry" x="-10%" y="-15%" width="120%" height="140%">
    <feTurbulence type="fractalNoise" baseFrequency=".32 .48" numOctaves="3" result="noise"/>
    <feDisplacementMap in="SourceGraphic" in2="noise" scale="3.8" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
</defs>
<g fill="url(#leaf)" filter="url(#dry)" transform="translate(6 8) skewX(-7)">
 <path transform="translate(13 4)" d="M7 36 Q27 39 81 24 L110 15 Q122 10 136 21 L135 25 L141 28 L114 31 Q70 34 30 50 Q19 55 7 36 M55 39 Q64 34 78 44 L79 48 L73 58 Q93 51 99 52 L115 64 L111 74 L103 103 Q93 132 78 137 L72 126 L52 109 L76 113 Q88 99 92 67 L88 66 L66 73 Q44 119 -4 137 L14 122 L3 127 Q48 94 57 49 Z M59 81 Q43 109 13 123 L39 102 Z M80 20 L108 12 L99 17 Z"/>
 <path transform="translate(149 -1)" d="M33 16 Q46 18 52 30 L49 37 L71 43 L77 56 Q69 62 61 55 L46 42 Q24 72 1 76 L5 72 L-2 74 Q38 38 33 16 M25 62 L51 52 L62 59 L58 64 L35 71 Z M10 80 L58 65 Q67 62 70 73 Q66 76 31 86 L19 91 Z M19 92 Q36 96 34 110 L27 109 Z M38 86 Q54 92 49 105 L42 102 Z M58 79 Q70 79 72 88 L53 111 L69 106 L70 111 L15 135 L5 122 L43 112 Z M82 34 Q94 35 96 42 L92 85 L87 94 L81 89 Z M111 4 Q133 10 134 20 L130 33 L127 112 Q125 140 112 146 L108 139 L104 140 L82 117 L104 123 L108 119 Q115 31 111 4 Z M129 88 L133 50 L132 96 L128 125 Z"/>
 <path transform="translate(288 4)" d="M10 40 Q22 43 24 49 L23 86 L19 94 L11 84 Z M36 11 Q48 12 56 23 L50 82 Q45 122 -3 142 L8 132 L-3 137 Q30 115 35 78 Q40 31 36 11 M56 44 Q71 45 97 32 L104 30 Q114 31 124 43 L118 55 L117 105 L110 127 L102 129 L95 116 Q77 116 58 125 L48 111 Q69 110 99 101 L100 82 L70 92 L60 81 L99 67 L101 48 Q88 49 68 58 Z M121 62 L120 103 L116 116 Z"/>
 <path transform="translate(418 1)" d="M48 6 Q78 6 77 24 L71 29 L62 26 L56 26 Z M21 28 L26 35 Q55 33 99 21 Q111 16 128 37 L126 41 L99 55 L104 37 L28 47 Q20 72 10 65 L7 54 Z M37 57 L79 45 Q88 42 97 53 L89 57 L50 67 Z M10 81 Q31 81 88 65 Q111 58 122 71 L122 76 L78 80 L39 91 L23 96 Z M54 80 Q70 78 77 88 L75 124 Q73 139 62 145 L56 138 L37 122 L55 125 Q61 115 54 80 M28 101 L40 103 Q32 125 1 132 L12 124 L3 127 Q23 110 28 101 M84 95 Q119 99 127 118 L128 128 L116 126 Z M107 106 L126 116 L124 110 Z"/>
</g>
<g transform="translate(552 85) rotate(4)">
  <rect width="23" height="43" fill="#bc2e20" rx="3"/>
  <g fill="none" stroke="#ffd692" stroke-width="1.15" stroke-linejoin="round">
   <rect x="2" y="2" width="19" height="39" rx="2"/>
   <path d="M5 10 L10 5 L14 10 M7 11 H13 M6 14 H14 M7 16 V18 H13 V16 M10 15 V19 M16 7 V15 M18 5 V20 H14 M5 24 L7 26 V31 L5 35 L8 37 H18 M10 24 H17 M13 23 V27 M10 28 H17 V35 H10 Z M10 31 H17 M10 33 H17"/>
  </g>
</g></svg>`
