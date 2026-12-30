import { DateWrapper, NSWrapper } from "./wrappers"
import { manage } from "./manager_improved"
import { createSeededRng } from "../qol"

export async function main(ns: NS) {
  ns.disableLog('brutessh')
  ns.disableLog('sqlinject')
  ns.disableLog('nuke')
  ns.disableLog('relaysmtp')
  ns.disableLog('ftpcrack')
  ns.disableLog('httpworm')
  ns.disableLog('scan')
  ns.disableLog('getHackingLevel')
  let seed = Date.now()
  ns.tprint(`Rng seed: ${seed}`)
  const ns_wrapper = new NSWrapper(ns, createSeededRng(seed))
  let tmp = new DateWrapper(ns_wrapper, 20000)
  tmp.disableLogs()
  ns_wrapper.disableLog('getServer')
  ns_wrapper.disableLog('sleep')
  ns_wrapper.disableLog('exec')
  ns_wrapper.disableLog('updateProcesses')
  await manage(ns_wrapper, tmp)
}