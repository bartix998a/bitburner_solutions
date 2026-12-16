import { ServerState, HackableServer, WorkingProcessInfo, WorkingProcessType } from "./classes"
import { assign_port } from "./port"
import { assertDefined } from "./qol"

/** @param {NS} ns */
function map_help(ns: NS, target_server: Server) {
  let target = target_server.hostname;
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

  return true
}

/** @param {NS} ns */
function map(ns: NS, node: Server, root_access: Set<Server>, hackable: Set<Server>, visited = new Set([node])) {
  var hosts = ns.scan(node.hostname);
  visited.add(node);

  let current = map_help(ns, node);

  if (current) {
    root_access.add(node);
  }

  if (node.requiredHackingSkill !== undefined &&
    node.requiredHackingSkill < ns.getHackingLevel()) {
    hackable.add(node);
  }

  for (let i = 0; i < hosts.length; i++) {
    if (!visited.has(ns.getServer(hosts[i]))) {
      map(ns, ns.getServer(hosts[i]), root_access, visited);
    }
  }
  return root_access;
}

function score_hackable_server(ns: NS, server: Server): HackableServer {
  let host = server.hostname;
  let amount = 0.8 * ns.getServerMaxMoney(host);

  let server_dud = ns.getServer(host);
  server_dud.hackDifficulty = server_dud.minDifficulty;
  server_dud.moneyAvailable = 0.8 * server_dud.moneyMax!
  let player = ns.getPlayer()
  // We look at the expected number of threads necessary 
  let hacking_threads = ns.hackAnalyzeThreads(host, amount) / ns.formulas.hacking.hackChance(server, player);//TODO: get chance on minimum ns.hackAnalyzeChance();
  // This may be a sulution to a different poroblem (bernouli trials)
  // The problem is as follows:
  // We have 3 attepmts to succeed until the growth cycle concludes, each attempt increases security so maybe less,
  // How much Ram will i use on average, what's the optimal number of threads to put down
  // Potentially, calculate day 0 equivalent by discounting?
  let growing_threads = ns.formulas.hacking.growThreads(server_dud, player, server_dud.moneyMax!);
  let weakening_threads = (ns.hackAnalyzeSecurity(hacking_threads, host) +
    ns.growthAnalyzeSecurity(growing_threads)) / ns.weakenAnalyze(1);

  let score = 1 / (hacking_threads * ns.formulas.hacking.hackTime(server_dud, player)
    + growing_threads * ns.formulas.hacking.growTime(server_dud, player)
    + weakening_threads * ns.formulas.hacking.weakenTime(server_dud, player));

  // last entry marks whether the server is ready to Run
  return new HackableServer(score, hacking_threads, growing_threads, weakening_threads, server, ServerState.SecurityNotPrepared);
}

// Make sure this function assigns weakens to counteract hacks/grows
function assign_ram(ns: NS, usable_servers: Server[], job: WorkingProcessType, to_assign: number, server: HackableServer, ports: Map<number, number>): boolean {
  for (let i = 0; i < usable_servers.length; i++) {
    usable_servers[i] = ns.getServer(usable_servers[i].hostname);
    let available_threads = Math.floor((usable_servers[i].maxRam - usable_servers[i].ramUsed) / 2)
    if (available_threads > 0) {
      let threads_count = Math.min(to_assign, Math.floor(available_threads))
      let port_no = assign_port();
      let pid_no = ns.exec("hack.js", usable_servers[i].hostname, available_threads, port_no, job, server.hostname)
      ports.set(pid_no, port_no)

      var time_func :(server: Server, player: Person) => number;
      switch (job) {
        case WorkingProcessType.grow:
          time_func = ns.formulas.hacking.growTime
          break
        case WorkingProcessType.hack:
          time_func = ns.formulas.hacking.hackTime
          break
        default:
          time_func = ns.formulas.hacking.weakenTime
          break
      }

      let process_info = new WorkingProcessInfo([port_no, job, server.hostname], "hack.js", 
        pid_no, threads_count, job, port_no, time_func(server, ns.getPlayer()))
      server.workingThreads.set(pid_no, process_info);
      to_assign -= threads_count;

    }
  }
  return to_assign == 0;
}

function process_msg(ns: NS, usable_servers: Server[], msg: string[], 
  server: HackableServer, ports: Map<number,number>): number {

  let pid_no = parseInt(msg[3]);
  assertDefined(pid_no);
  let process = server.workingThreads.get(pid_no);
  assertDefined(process);

  let res = process.threads;

  switch (msg[0]) {
    case "hack":

      if (msg[2] === "0") {
        let shortest_finish = Math.min(...Array.from(server.workingThreads.values()).map(
          (proc: WorkingProcessInfo) => proc.work_type !== "hack" ? proc.expected_finish : Number.MAX_SAFE_INTEGER));
        let predicted_work_time = ns.formulas.hacking.hackTime(server, ns.getPlayer());
        let now = Date.now();

        if (now + predicted_work_time + 50 < shortest_finish) {
          assign_ram(ns, usable_servers, WorkingProcessType.hack, process.threads, server, ports);
          res = 0;
        }
      }

      server.moneyAvailable -= Number.parseInt(msg[2]);
      break;
    case "grow":
      server.moneyAvailable += Number.parseInt(msg[2]);
      

  } 

  server.workingThreads.delete(pid_no)
  ports.delete(pid_no)
  server.UpdateServerState(ns);
  if (server.workingThreads.size === 0) {
    if (server.hackDifficulty !== server.minDifficulty) {
      server.state = ServerState.SecurityNotPrepared;
    } else if (server.moneyAvailable !== server.moneyMax) {
      server.state = ServerState.GrowthNotSetUp;
    } else {
      server.state = ServerState.ReadyForCycle;
    }
  }
  return res;
}

/** @param {NS} ns */
async function manage(ns: NS) {
  var hackale_servers_tmp = new Set<Server>([]);
  var usable_servers = Array.from(map(ns, ns.getServer("home"), new Set<Server>([]), hackale_servers_tmp));
  usable_servers = usable_servers.sort((a: Server, b: Server) => b.maxRam - a.maxRam);
  let hackable_servers = Array.from(hackale_servers_tmp).map((a: Server) => score_hackable_server(ns, a))
  hackable_servers = hackable_servers.sort((a, b) => b.score - a.score);
  let usable_threads = usable_servers.map((a: Server) => a.maxRam / 2);
  let ports = new Map<number, number>();


  while (true) {

    for (let i = 0; i < hackable_servers.length; i++) {

      let state = hackable_servers[i].state;
      if (state == ServerState.SecurityNotPrepared || state == ServerState.GrowthNotSetUp) {
        let to_assign = 0;
        let operation = WorkingProcessType.weaken;

        if (state == ServerState.SecurityNotPrepared) {
          let current_diff = hackable_servers[i].hackDifficulty
          let min_diff = hackable_servers[i].minDifficulty
          assertDefined(current_diff);
          assertDefined(min_diff)
          to_assign = (current_diff - min_diff) / ns.formulas.hacking.weakenEffect(1)
          operation = WorkingProcessType.weaken;
        }

        if (state == ServerState.GrowthNotSetUp) {
          // Wrong, we need to weaken as well
          to_assign = ns.formulas.hacking.growThreads(hackable_servers[i], ns.getPlayer(),
            hackable_servers[i].moneyMax!);
          operation = WorkingProcessType.grow;
        }

        to_assign = Math.min(to_assign, total_threads)

        total_threads -= assign_ram(ns, usable_servers, operation, to_assign, hackable_servers[i], ports) ? to_assign : 0;
      }

      if (state == ServerState.ReadyForCycle
        && total_threads >= hackable_servers[i].growingThreads
        + hackable_servers[i].hackingThreads
        + hackable_servers[i].weakeningThreads) {

        total_threads -= assign_ram(ns, usable_servers, WorkingProcessType.grow,
          hackable_servers[i].growingThreads, hackable_servers[i], ports) ? hackable_servers[i].growingThreads : 0;
        total_threads -= assign_ram(ns, usable_servers, WorkingProcessType.weaken, 
          hackable_servers[i].weakeningThreads, hackable_servers[i], ports) ? hackable_servers[i].weakeningThreads : 0;
        total_threads -= assign_ram(ns, usable_servers, WorkingProcessType.hack, 
          hackable_servers[i].hackingThreads, hackable_servers[i], ports) ? hackable_servers[i].hackingThreads : 0;
        hackable_servers[i].state = ServerState.DuringCycle;
      }
    }

    let pid_no = await Promise.any(ports.entries().map((port_pair: [number, number]) => new Promise<number>((resolve, reject) =>
      ns.port.nextWrite(port_pair[1]).then(() => resolve(port_pair[0])))))
    let port_no = ports.get(pid_no);
    assertDefined(port_no)

    let msg = String(ns.port.read(port_no)).split(" ");
    let server = hackable_servers.find((serv: HackableServer) => serv.hostname === msg[1])
    assertDefined(server)
    
    total_threads += process_msg(ns, usable_servers, msg, server, ports);
    

  }

}

/** @param {NS} ns */
export async function main(ns: NS) {
  manage(ns);
}