const paths: Record<string, string> = {
  sword: 'M4 20l5-5M3 15l6 6M7 13 17 3l4-1-1 5L10 17M9 15l8-8M4 4l4 1 3 3m3 6 3 3m-1-4 5 5m-6 3 6-6',
  sun: 'M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2.5 2.5m11 11L20 20M4 20l2.5-2.5m11-11L20 4M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0ZM12 9l1 2 2 1-2 1-1 2-1-2-2-1 2-1Z',
  crown: 'M3 7l4 4 5-7 5 7 4-4-2 10H5ZM6 20h12M12 11v2',
  drag: 'M9 12V5a1.6 1.6 0 0 1 3.2 0v6-2a1.5 1.5 0 0 1 3 0v2a1.5 1.5 0 0 1 3 0v1a1.4 1.4 0 0 1 2.8 0v4l-3 6H10l-6-8a1.7 1.7 0 0 1 2-2l3 2ZM5 8l-3-3 3-3M2 5h5',
  sound: 'M3 9h4l5-4v14l-5-4H3ZM15 8q4 4 0 8M18 5q7 7 0 14',
  silent: 'M3 9h4l5-4v14l-5-4H3ZM16 9l6 6m0-6-6 6',
  pause: 'M9 6v12M15 6v12',
  dash: 'M2 8h8M3 12h4M1 16h9M10 5l7 7-7 7m6-14 7 7-7 7',
}
export const icon = (key: string) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="${key === 'pause' ? 3 : 1.6}"><path d="${paths[key]}"/></svg>`
