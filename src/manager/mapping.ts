import { assert, assertDefined } from "../qol"
import { ServerState, HackableServer, UsableServer, WINDOW_SIZE, HACK_PORTION } from "./classes"

function map_help(ns: NS, target_server: Server) {
  const target = target_server.hostname;
  // could be done more efficently, I don't care
  if (ns.fileExists("BruteSSH.exe", "home")) {
    ns.brutessh(target);
  }

  if (ns.fileExists("FTPCrack.exe", "home")) {
    ns.ftpcrack(target);
  }

  if (ns.fileExists("relaySMTP.exe", "home")) {
    ns.relaysmtp(target);
  }

  if (ns.fileExists("HTTPworm.exe", "home")) {
    ns.httpworm(target);
  }

  if (ns.fileExists("SQLInject.exe", "home")) {
    ns.sqlinject(target);
  }

  // Get root access to target server
  if (!ns.nuke(target)) {
    return false;
  }

  if (target_server.maxRam === 0) {
    return false;
  }

  return true
}

export function map_servers(ns: NS, node: Server, root_access: Set<Server>, hackable: Set<Server>, visited: Array<Server>) {
  const hosts = ns.scan(node.hostname);
  visited.push(node);

  const current = map_help(ns, node);

  if (current) {
    root_access.add(node);
  }

  if (node.requiredHackingSkill !== undefined &&
    node.requiredHackingSkill < ns.getHackingLevel() 
    && node.moneyMax !== undefined 
    && node.moneyMax > 0) {
    hackable.add(node);
  }

  for (let i = 0; i < hosts.length; i++) {
    if (!visited.find((a) => hosts[i] == a.hostname)) {
      map_servers(ns, structuredClone(ns.getServer(hosts[i])), root_access, hackable, visited);
    }
  }
  return root_access;
}

export function score_hackable_server(ns: NS, server: Server): HackableServer {
  const host = server.hostname;

  const server_dud = structuredClone(ns.getServer(host));
  server_dud.hackDifficulty = server_dud.minDifficulty;
  assertDefined(server_dud.moneyMax, "serverDud impossible to score")
  server_dud.moneyAvailable = server_dud.moneyMax

  const player = ns.getPlayer()
  const hacking_threads = (1 - HACK_PORTION) / ns.formulas.hacking.hackPercent(server_dud, player)
  server_dud.moneyAvailable = HACK_PORTION * server_dud.moneyMax
  const growing_threads = ns.formulas.hacking.growThreads(server_dud, player, server_dud.moneyMax);
  const weakening_threads = (ns.hackAnalyzeSecurity(hacking_threads, host) +
    ns.growthAnalyzeSecurity(growing_threads)) / ns.weakenAnalyze(1);

  const score = server_dud.moneyMax / (hacking_threads * ns.formulas.hacking.hackTime(server_dud, player)
    + growing_threads * ns.formulas.hacking.growTime(server_dud, player)
    + weakening_threads * ns.formulas.hacking.weakenTime(server_dud, player));

  // last entry marks whether the server is ready to Run
  return new HackableServer(score, hacking_threads, growing_threads, weakening_threads, server, ServerState.SecurityNotPrepared);
}