import { DateWrapper, NSWrapper } from "./wrappers"
import { manage } from "./manager_improved"
import { createSeededRng } from "../qol"
import { global_manager } from "./global_wrappers"

export async function main(ns: NS) {
  global_manager.current_time = 0
  global_manager.current_money = 0
  ns.print(global_manager)
  ns.disableLog('brutessh')
  ns.disableLog('sqlinject')
  ns.disableLog('nuke')
  ns.disableLog('relaysmtp')
  ns.disableLog('ftpcrack')
  ns.disableLog('httpworm')
  ns.disableLog('scan')
  ns.disableLog('getHackingLevel')
  ns.disableLog('scp')
  let seed = Date.now()
  ns.tprint(`Rng seed: ${seed}`)
  const ns_wrapper = new NSWrapper(ns, createSeededRng(seed))
  let tmp = new DateWrapper(ns_wrapper, 50000)
  tmp.disableLogs()
  ns_wrapper.disableLog('getServer')
  ns_wrapper.disableLog('sleep')
  // ns_wrapper.disableLog('exec')
  ns_wrapper.disableLog('updateProcesses')
  ns_wrapper.disableLog('cloud')
  await manage(ns_wrapper, tmp)
}