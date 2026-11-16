import { SvgXml } from 'react-native-svg';

/** 웹 프론트엔드(frontend/js/ui.js)와 같은 아이콘. 플랫폼마다 똑같이 보이도록 SVG로 그린다. */
const PATHS: Record<string, string> = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-6h4v6"/>',
  devices:
    '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  routine: '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>',
  chart: '<path d="M4 20h16"/><path d="M7 16v-5"/><path d="M12 16V6"/><path d="M17 16v-8"/>',
  menu: '<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  chevron: '<path d="M9 5l7 7-7 7"/>',
  chevronDown: '<path d="M5 9l7 7 7-7"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  star: '<path d="m12 4 2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z"/>',
  power: '<path d="M12 3v9"/><path d="M6.5 7a8 8 0 1 0 11 0"/>',
  play: '<path d="M7 5v14l12-7z"/>',
  stethoscope:
    '<path d="M6 3v6a5 5 0 0 0 10 0V3"/><path d="M11 14v2a4 4 0 0 0 8 0v-2"/><circle cx="19" cy="12" r="2"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.7 2.2c-.8.5-1.2 1-1.2 1.8"/><path d="M12 17h.01"/>',
  logout: '<path d="M10 4H5v16h5"/><path d="M14 8l4 4-4 4"/><path d="M18 12H9"/>',
  AIR_CONDITIONER:
    '<rect x="3" y="5" width="18" height="8" rx="2"/><path d="M7 10h10"/><path d="M8 16c0 2-1 3-2 4"/><path d="M12 16v4"/><path d="M16 16c0 2 1 3 2 4"/>',
  AIR_PURIFIER:
    '<rect x="6" y="3" width="12" height="18" rx="3"/><circle cx="12" cy="9" r="3"/><path d="M9 16h6"/><path d="M9 18.5h6"/>',
  WASHER:
    '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="13" r="4.5"/><path d="M7 6.5h3"/><path d="M16.5 6.5h.01"/>',
  DRYER:
    '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="13" r="4.5"/><path d="M10.5 11.5c1 1 -.5 2 .5 3"/><path d="M13 11.5c1 1 -.5 2 .5 3"/><path d="M7 6.5h3"/>',
  REFRIGERATOR:
    '<rect x="6" y="2.5" width="12" height="19" rx="2"/><path d="M6 10h12"/><path d="M9 5.5v2"/><path d="M9 13v3"/>',
  DISHWASHER:
    '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 8h16"/><path d="M7 5.5h3"/><path d="M8 12.5h8"/><path d="M8 16.5h8"/>',
  ROBOT_VACUUM: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="9" r="2"/><path d="M6.5 15h11"/>',
  TV: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 20h8"/>',
  LIGHT:
    '<path d="M9 17h6"/><path d="M10 20.5h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.4.3.5.7.5 1.1h6c0-.4.1-.8.5-1.1A6 6 0 0 0 12 3z"/>',
};

type Props = { name: string; color: string; size?: number; filled?: boolean };

export function Icon({ name, color, size = 24, filled = false }: Props) {
  const xml = `<svg viewBox="0 0 24 24" fill="${filled ? color : 'none'}" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${PATHS[name] ?? ''}</svg>`;
  return <SvgXml xml={xml} width={size} height={size} />;
}
