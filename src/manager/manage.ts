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
  ns.disableLog('getServer')
  ns.disableLog('sleep')
  ns.disableLog('scp')
  // ns.disableLog('exec')
  await manage(ns, Date)
}