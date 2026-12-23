import { DateWrapper, NSWrapper } from "./wrappers"
import { manage } from "./manager_improved"

export async function main(ns: NS) {
  ns.disableLog('brutessh')
  ns.disableLog('sqlinject')
  ns.disableLog('nuke')
  ns.disableLog('relaysmtp')
  ns.disableLog('ftpcrack')
  ns.disableLog('httpworm')
  const ns_wrapper = new NSWrapper(ns)
  let tmp = new DateWrapper(ns_wrapper)
  ns_wrapper.disableLog('getServer')
  await manage(ns_wrapper, tmp)
}