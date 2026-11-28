export const REGION_META = {
  US: { zh: '美国', en: 'United States', lat: 37.09, lon: -118.24 },
  HK: { zh: '中国香港', en: 'Hong Kong', lat: 22.32, lon: 114.17 },
  CN: { zh: '中国内地', en: 'China', lat: 31.23, lon: 121.47 },
  TW: { zh: '中国台湾', en: 'Taiwan', lat: 25.03, lon: 121.56 },
  MO: { zh: '中国澳门', en: 'Macau', lat: 22.2, lon: 113.54 },
  JP: { zh: '日本', en: 'Japan', lat: 35.68, lon: 139.69 },
  SG: { zh: '新加坡', en: 'Singapore', lat: 1.35, lon: 103.82 },
  KR: { zh: '韩国', en: 'South Korea', lat: 37.57, lon: 126.98 },
  DE: { zh: '德国', en: 'Germany', lat: 50.11, lon: 8.68 },
  GB: { zh: '英国', en: 'United Kingdom', lat: 51.51, lon: -0.13 },
  UK: { zh: '英国', en: 'United Kingdom', lat: 51.51, lon: -0.13 },
  FR: { zh: '法国', en: 'France', lat: 48.86, lon: 2.35 },
  NL: { zh: '荷兰', en: 'Netherlands', lat: 52.37, lon: 4.9 },
  CA: { zh: '加拿大', en: 'Canada', lat: 49.28, lon: -123.12 },
  AU: { zh: '澳大利亚', en: 'Australia', lat: -33.87, lon: 151.21 },
  RU: { zh: '俄罗斯', en: 'Russia', lat: 55.75, lon: 37.62 },
  IN: { zh: '印度', en: 'India', lat: 19.08, lon: 72.88 },
  BR: { zh: '巴西', en: 'Brazil', lat: -23.55, lon: -46.63 },
  SE: { zh: '瑞典', en: 'Sweden', lat: 59.33, lon: 18.07 },
  CH: { zh: '瑞士', en: 'Switzerland', lat: 47.37, lon: 8.54 },
  FI: { zh: '芬兰', en: 'Finland', lat: 60.17, lon: 24.94 },
  NO: { zh: '挪威', en: 'Norway', lat: 59.91, lon: 10.75 },
  PL: { zh: '波兰', en: 'Poland', lat: 52.23, lon: 21.01 },
  IT: { zh: '意大利', en: 'Italy', lat: 45.46, lon: 9.19 },
  ES: { zh: '西班牙', en: 'Spain', lat: 40.42, lon: -3.7 },
  TR: { zh: '土耳其', en: 'Turkey', lat: 41.01, lon: 28.98 },
  VN: { zh: '越南', en: 'Vietnam', lat: 10.82, lon: 106.63 },
  TH: { zh: '泰国', en: 'Thailand', lat: 13.76, lon: 100.5 },
  MY: { zh: '马来西亚', en: 'Malaysia', lat: 3.14, lon: 101.69 },
  ID: { zh: '印度尼西亚', en: 'Indonesia', lat: -6.21, lon: 106.85 },
  PH: { zh: '菲律宾', en: 'Philippines', lat: 14.6, lon: 120.98 },
  AE: { zh: '阿联酋', en: 'UAE', lat: 25.2, lon: 55.27 },
  ZA: { zh: '南非', en: 'South Africa', lat: -26.2, lon: 28.05 },
  LU: { zh: '卢森堡', en: 'Luxembourg', lat: 49.61, lon: 6.13 },
  IE: { zh: '爱尔兰', en: 'Ireland', lat: 53.35, lon: -6.26 },
  AT: { zh: '奥地利', en: 'Austria', lat: 48.21, lon: 16.37 },
  CZ: { zh: '捷克', en: 'Czechia', lat: 50.08, lon: 14.44 }
}

export function getRegionLabel(code, isEn = false) {
  const key = String(code || '').trim().toUpperCase()
  if (!key) return isEn ? 'Unknown' : '未知地区'
  const meta = REGION_META[key]
  if (!meta) return key
  return isEn ? meta.en : meta.zh
}

export function getRegionCoords(code) {
  const key = String(code || '').trim().toUpperCase()
  if (REGION_META[key]) return REGION_META[key]
  let hash = 0
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) | 0
  return {
    lat: ((Math.abs(hash) % 100) - 45),
    lon: ((Math.abs(hash * 7) % 300) - 150)
  }
}

// Lightweight simplified continent outlines [lon, lat] for crisp zero-dependency 3D globe rendering
export const CONTINENT_POLYGONS = [
  // North America
  [[-168,66],[-141,69],[-122,70],[-95,70],[-78,63],[-60,47],[-67,44],[-75,35],[-81,25],[-88,21],[-97,20],[-105,20],[-117,32],[-124,42],[-130,54],[-152,60],[-168,66]],
  // South America
  [[-78,9],[-62,10],[-50,0],[-35,-6],[-38,-15],[-42,-23],[-54,-34],[-66,-45],[-70,-54],[-75,-46],[-71,-18],[-81,-5],[-78,9]],
  // Europe
  [[-9,37],[-9,43],[-2,43],[2,51],[8,54],[10,58],[5,62],[18,70],[30,70],[40,66],[42,46],[28,41],[22,37],[16,38],[12,44],[4,43],[-5,36],[-9,37]],
  // Africa
  [[-17,15],[-6,35],[10,37],[32,31],[43,12],[51,11],[40,-10],[33,-26],[20,-35],[12,-18],[9,4],[-8,5],[-17,15]],
  // Asia
  [[36,36],[42,46],[60,68],[105,73],[140,72],[170,66],[160,55],[141,53],[135,43],[128,35],[122,31],[118,24],[109,20],[103,1],[98,16],[88,22],[77,8],[67,25],[56,26],[45,13],[36,36]],
  // Japan
  [[130,31],[136,34],[141,38],[145,44],[141,45],[138,39],[131,34],[130,31]],
  // Australia
  [[114,-22],[130,-12],[142,-11],[153,-26],[150,-38],[138,-35],[124,-33],[115,-34],[114,-22]]
]
