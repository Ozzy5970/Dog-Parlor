// Keep sample names, codes, local persistence and data generation out of the live build.
import * as rehearsal from './sample'
export const demo = import.meta.env.DEV && import.meta.env.VITE_REHEARSAL === 'yes'
export const guest = rehearsal.guest
function unavailable(): never {
  throw new Error('Sample data is unavailable.')
}
export const people = demo ? rehearsal.people : []
export const cache = demo ? rehearsal.cache : ''
export const fromCache = demo ? rehearsal.fromCache : unavailable
export const openingSample = demo ? rehearsal.openingSample : unavailable
export const operator = demo ? rehearsal.operator : unavailable
export const practiceStaff = demo ? rehearsal.practiceStaff : unavailable
export const savePracticeStaff = demo ? rehearsal.savePracticeStaff : unavailable
export const checkDemoPassword = demo ? rehearsal.checkDemoPassword : unavailable
