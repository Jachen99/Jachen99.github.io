import React from 'react';

const paths = {
  mind: 'M12 6a3.5 3.5 0 0 0-7 0v1a4 4 0 0 0-2 6.7A4 4 0 0 0 6 19a3.2 3.2 0 0 0 6-.5V6a3.5 3.5 0 0 1 7 0v1a4 4 0 0 1 2 6.7A4 4 0 0 1 18 19a3.2 3.2 0 0 1-6-.5M5 7q0 2 2 2m12-2q0 2-2 2m-5 2q0 3-3 3m3-3q0 3 3 3',
  vision: 'M2 12Q12-4 22 12 12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  core: 'M12 20.5 3.8 12A5.5 5.5 0 0 1 12 4.8 5.5 5.5 0 0 1 20.2 12Z',
  build: 'm7 7-5 5 5 5m10-10 5 5-5 5m-3-14-4 18',
  move: 'M3 17c3 0 10-11 11-14l3 2c-1 3 1 5 4 5l1 2-10 8H3Zm8-8 2 2m-5 1 2 2M4 6h3M2 10h2',
  down: 'M12 4v16m-7-7 7 7 7-7',
  mail: 'M4 4.5h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2ZM2 6l10 7 10-7',
  java: 'M3 10h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6ZM17 11h2a3 3 0 0 1 0 6h-2M6 2c-2 2 2 3 0 5m5-5c-2 2 2 3 0 5m5-5c-2 2 2 3 0 5',
  search: 'M17.5 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2 5.5 6 6',
  stability: 'M12 2 3 6v6c0 5 6 9 9 10 3-1 9-5 9-10V6ZM8 12l3 3 5-6',
  ai: 'M10 4q1 9 9 10-8 1-9 9-1-8-9-9 8-1 9-10Zm9-3v7m-3.5-3.5h7',
  data: 'M20 5.5a8 3.5 0 1 1-16 0 8 3.5 0 1 1 16 0Zm-16 0v13a8 3.5 0 0 0 16 0v-13M4 12a8 3.5 0 0 0 16 0',
  engineering: 'M2 7l10-5 10 5-10 5Zm0 5 10 5 10-5M2 17l10 5 10-5',
};

export default function Icon({name, size = 24}) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
