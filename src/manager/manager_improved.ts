import { ServerState, HackableServer, UsableServer, WINDOW_SIZE, HACK_PORTION } from "./classes"
import { assert, assertDefined } from "../qol"
import { schedule_operation } from "./schedule"

/** @param {NS} ns */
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

/** @param {NS} ns */
function map_servers(ns: NS, node: Server, root_access: Set<Server>, hackable: Set<Server>, visited: Array<Server>) {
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

function score_hackable_server(ns: NS, server: Server): HackableServer {
  const host = server.hostname;

  const server_dud = structuredClone(ns.getServer(host));
  server_dud.hackDifficulty = server_dud.minDifficulty;
  assertDefined(server_dud.moneyMax, "serverDud impossible to score")
  server_dud.moneyAvailable = server_dud.moneyMax

  const player = ns.getPlayer()
  const hacking_threads = (1 - HACK_PORTION) / ns.formulas.hacking.hackPercent(server_dud, player)
  server_dud.moneyAvailable = HACK_PORTION * server_dud.moneyMax
  // This may be a sulution to a different poroblem (bernouli trials)
  // The problem is as follows:
  // We have 3 attepmts to succeed until the growth cycle concludes, each attempt increases security so maybe less,
  // How much Ram will i use on average, what's the optimal number of threads to put down
  // Potentially, calculate day 0 equivalent by discounting?
  const growing_threads = ns.formulas.hacking.growThreads(server_dud, player, server_dud.moneyMax);
  const weakening_threads = (ns.hackAnalyzeSecurity(hacking_threads, host) +
    ns.growthAnalyzeSecurity(growing_threads)) / ns.weakenAnalyze(1);

  const score = server_dud.moneyMax / (hacking_threads * ns.formulas.hacking.hackTime(server_dud, player)
    + growing_threads * ns.formulas.hacking.growTime(server_dud, player)
    + weakening_threads * ns.formulas.hacking.weakenTime(server_dud, player));

  // last entry marks whether the server is ready to Run
  return new HackableServer(score, hacking_threads, growing_threads, weakening_threads, server, ServerState.SecurityNotPrepared);
}

/** 
 * Runs the loop for managing the hacks.
 * @param {NS} ns 
 * @param {DateConstructor} date `Date` for normal use. May use another DateConstructor for testing. uses only the function `now`.
 * */
export async function manage(ns: NS, date: DateConstructor) :Promise<void> {
  const hackale_servers_tmp = new Set<Server>([]);
  const usable_servers_tmp = new Set<Server>([])

  let now = date.now();
  if (now % WINDOW_SIZE !== 0) {
    await ns.sleep(WINDOW_SIZE - (now % WINDOW_SIZE))
    now = now + WINDOW_SIZE - (now % WINDOW_SIZE);
  }
  
  map_servers(ns, ns.getServer("home"), usable_servers_tmp, hackale_servers_tmp, [])
  const usable_servers: UsableServer[] = Array.from(usable_servers_tmp)
    .map((a: Server) => new UsableServer(a, now));

  let hackable_servers = Array.from(hackale_servers_tmp).map((a: Server) => score_hackable_server(ns, a))
  hackable_servers = hackable_servers.sort((a, b) => b.score - a.score);
  let scheduled_hacks: [start_time: number, host: string, threads: number, args: ScriptArg[]][] = [];


  while (true) {
    now = date.now();
    now -= now % WINDOW_SIZE;

    hackable_servers.forEach((a) => a.removeOutdated(now));
    hackable_servers
    .filter((serv) => serv.stateCheck === Number.MAX_SAFE_INTEGER - 1)
    .forEach((serv) => {schedule_operation(ns, serv, usable_servers, scheduled_hacks, now)})

    const to_execute_idx = scheduled_hacks.findLastIndex((a) => a[0] <= now);
    scheduled_hacks.slice(0, to_execute_idx + 1).forEach(
      (a) => {
        try {
          ns.exec("hack.js", a[1], a[2], ...a[3])
        } catch (error) {
          ns.print(`now: ${now}`)
          throw error
        }
        
      }
    )
    scheduled_hacks = scheduled_hacks.slice(to_execute_idx + 1)

    hackable_servers
    .forEach((serv) => {
      if (now >= serv.stateCheck) {
        serv.updateState(ns);
      }
    })
    usable_servers
    .forEach((serv) => serv.removeOutdated(now))

    const now_tmp = date.now()
    assert(now_tmp - now < WINDOW_SIZE, `Scheduling took too long, exec time ${now_tmp - now}, current time ${now_tmp},  window_start ${now}`)
    await ns.sleep(WINDOW_SIZE - (now_tmp % WINDOW_SIZE))
  }


}
