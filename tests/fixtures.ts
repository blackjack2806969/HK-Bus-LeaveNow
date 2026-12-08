import type { EtaDb } from 'hk-bus-eta'

export const publicOrigin = { lat: 22.32389, lng: 114.17582 }
export const boardingStop = { lat: 22.32495, lng: 114.17448 }
const common = {
  co: ['kmb'],
  route: '1',
  fares: null,
  faresHoliday: null,
  freq: null,
  jt: null,
  seq: 0,
  serviceType: '1',
  gtfsId: '',
  nlbId: '',
}
const north = { zh: '竹園邨', en: 'CHUK YUEN ESTATE' }
const south = { zh: '尖沙咀碼頭', en: 'STAR FERRY' }

export const fixtureDb = {
  routeList: {
    '1+1+CHUK YUEN ESTATE+STAR FERRY': {
      ...common, orig: north, dest: south, bound: { kmb: 'O' },
      stops: { kmb: ['KNIGHT', '60F1DDDCB555E319', 'MOKO', 'FERRY'] },
    },
    '1+1+STAR FERRY+CHUK YUEN ESTATE': {
      ...common, orig: south, dest: north, bound: { kmb: 'I' },
      stops: { kmb: ['FERRY', 'OPPOSITE', 'ESTATE'] },
    },
    '1+2+CHUK YUEN ESTATE+STAR FERRY': {
      ...common, serviceType: '2', orig: north, dest: south, bound: { kmb: 'O' },
      stops: { kmb: ['KNIGHT', 'MOKO', 'FERRY'] },
    },
    '1+1+Central (Macao Ferry)+Happy Valley (Upper)': {
      ...common, co: ['ctb'], orig: { zh: '中環（港澳碼頭）', en: 'Central (Macao Ferry)' },
      dest: { zh: '跑馬地（上）', en: 'Happy Valley (Upper)' }, bound: { ctb: 'O' },
      stops: { ctb: ['CTB', 'HV'] },
    },
  },
  stopList: {
    KNIGHT: { name: { zh: '勵德街', en: 'Knight Street' }, location: { lat: 22.32536, lng: 114.17689 } },
    '60F1DDDCB555E319': { name: { zh: '拔萃男書院，太子道西', en: 'Diocesan Boys’ School' }, location: boardingStop },
    MOKO: { name: { zh: '協和小學，MOKO', en: 'MOKO' }, location: { lat: 22.32461, lng: 114.17257 } },
    OPPOSITE: { name: { zh: '洗衣街', en: 'Sai Yee Street' }, location: { lat: 22.3242, lng: 114.1759 } },
    FERRY: { name: south, location: { lat: 22.294, lng: 114.17 } },
    ESTATE: { name: north, location: { lat: 22.346, lng: 114.193 } },
    CTB: { name: { zh: '中環站', en: 'Central Station' }, location: { lat: 22.284, lng: 114.154 } },
    HV: { name: { zh: '跑馬地', en: 'Happy Valley' }, location: { lat: 22.272, lng: 114.183 } },
  },
  holidays: [], stopMap: {}, serviceDayMap: {},
} as unknown as EtaDb
