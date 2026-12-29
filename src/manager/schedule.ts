import { ServerState, HackableServer, WorkingProcessType, UsableServer, WINDOW_SIZE, HACK_PORTION } from "./classes"
import { assert, assertDefined } from "../qol"

/**
 * 
 * @param t1 start time 
 * @param t2 end time
 * @param usable_servers an array of all servers that can host scripts
 * @returns minimum ram count available between [t1,t2]
 */
function minimum_rams_avaiable(t1: number, t2: number, usable_servers: UsableServer[]) {
  return usable_servers.map((serv: UsableServer) =>
    Math.min(...serv.ramTimestamps
      .filter((ts, idx) => 
        (t1 <= ts.timestamp && ts.timestamp <= t2) //the interval described inside of the lookup
        || (ts.timestamp < t1 && (idx === serv.ramTimestamps.length - 1 || t1 < serv.ramTimestamps[idx + 1].timestamp)) 
      )
      .map((ts) => ts.ramAvailable))
  )
    .map((ram_count, idx) => [ram_count, idx])
    .sort((a, b) => a[0] - b[0])
}

/**
 * finds servers to run ramUsed on and reserves the ram for scripts
 * @param t1 start time
 * @param t2 end time
 * @param usable_servers array of all servers that can host scripts
 * @param ram_used ram to be reserved
 * @returns minimum ram count available between [t1,t2] 
 */
function server_to_run(t1: number, t2: number, usable_servers: UsableServer[], ram_used: number) {
  const res = minimum_rams_avaiable(t1, t2, usable_servers)
    .filter((r_count) => r_count[0] >= ram_used)
    .reduce((a, b) => a[0] >= b[0] ? a : b, [0, -1])[1]

  if (res !== -1) {
    usable_servers[res].updateRam(t1, t2 + WINDOW_SIZE, ram_used);
  }

  return res;
}

function get_offset(time: number) {
  return (time / WINDOW_SIZE) - Math.trunc(time / WINDOW_SIZE) >= 0.5 ? WINDOW_SIZE : 0;
}

function get_weaken_offset(ns: NS, target: Server) {
  return get_offset(ns.formulas.hacking.weakenTime(target, ns.getPlayer()));
}

function get_grow_offset(ns: NS, target: Server) {
  return get_offset(ns.formulas.hacking.growTime(target, ns.getPlayer()))
}

function get_hack_offset(ns: NS, target: Server) {
  return get_offset(ns.formulas.hacking.hackTime(target, ns.getPlayer()))
}

function schedule_weaken(ns: NS, target: HackableServer, usable_servers: UsableServer[],
  scheduled_hacks: [number, string, number, ScriptArg[]][], end: number, to_assign_sec = target.hackDifficulty): boolean {
  assert(end % WINDOW_SIZE === 0, `Window endtime at an incorrect point when scheduling weaken, endtime: ${end}`)
  const weaken_offset = get_weaken_offset(ns, target);

  let start = end - ns.formulas.hacking.weakenTime(target, ns.getPlayer()) - weaken_offset;
  start -= (start % WINDOW_SIZE) - WINDOW_SIZE

  if (!target.check_slot(false, start) || !target.check_slot(true, end)) {
    return false;
  }

  // TODO: consider cores
  const rams_weaken = minimum_rams_avaiable(start, end, usable_servers);
  let to_assign = (to_assign_sec - target.minDifficulty) / ns.formulas.hacking.weakenEffect(1)
  to_assign = Math.ceil(to_assign)
  to_assign *= 2

  end -= (end % WINDOW_SIZE)

  let available_ram = rams_weaken.map((a) => a[0]).reduce((a, b) => a + b, 0)

  if (available_ram < to_assign) {
    usable_servers.forEach((serv) => serv.restore())
    target.restore()
    return false;
  }

  for (let i = 0; i < rams_weaken.length && to_assign > 0; i++) {
    if (rams_weaken[i][0] > 0) {
      // if(usable_servers[rams_weaken[i][1]].hostname === 'netlink') {
      //   ns.print('Planned weaken:')
      //   ns.print(usable_servers[rams_weaken[i][1]].ramTimestamps)
      //   ns.print(`start: ${start}`)
      //   ns.print(`end: ${end}`)
      //   ns.print(`ram: ${rams_weaken[i][0]} ${to_assign}`)
      //   ns.print(`times: ${end + WINDOW_SIZE - start} ${ns.formulas.hacking.weakenTime(target, ns.getPlayer())}`)
      //   ns.print(`offset: ${weaken_offset}`)
      // }
      scheduled_hacks.push([start, usable_servers[rams_weaken[i][1]].hostname,
        Math.min(rams_weaken[i][0] / 2, to_assign / 2), ["weaken", target.hostname]])
      usable_servers[rams_weaken[i][1]].updateRam(start, end + WINDOW_SIZE, Math.min(rams_weaken[i][0], to_assign));
      to_assign -= Math.min(rams_weaken[i][0], to_assign)
      rams_weaken[i][0] -= Math.min(rams_weaken[i][0], to_assign)
    }
  }

  target.addHack(end)
  target.addStart(start)

  return true;
}

function schedule_growth(ns: NS, target: HackableServer, usable_servers: UsableServer[],
  scheduled_hacks: [number, string, number, ScriptArg[]][], end: number, on_top = false): boolean {
  assert(end % WINDOW_SIZE === 0, `Window endtime at an incorrect point when scheduling growth, endtime: ${end}`)
  const weaken_offset = get_weaken_offset(ns, target);
  const grow_offset = get_grow_offset(ns, target)
  const grow_end = end - WINDOW_SIZE - weaken_offset

  let grow_start = grow_end - ns.formulas.hacking.growTime(target, ns.getPlayer()) - grow_offset
  const hacks_to_concat: [number, string, number, ScriptArg[]][] = []

  
  

  if (!target.check_slot(false, grow_start) || !target.check_slot(true, grow_end) ||
    (grow_offset !== 0 && !target.check_slot(true, grow_end - WINDOW_SIZE))) {
    return false;
  }

  const grow_ram = ns.formulas.hacking.growThreads(target, ns.getPlayer(), target.moneyMax) * 2;
  grow_start -= (grow_start % WINDOW_SIZE) - WINDOW_SIZE
  const server_to_use = server_to_run(grow_start, grow_end + WINDOW_SIZE, usable_servers, grow_ram);

  if (server_to_use === -1) {
    usable_servers.forEach((serv) => serv.restore())
    target.restore()
    return false;
  }

  const to_assign = target.minDifficulty + ns.growthAnalyzeSecurity(grow_ram / 2)

  if (!schedule_weaken(ns, target, usable_servers, on_top ? hacks_to_concat : scheduled_hacks, end, to_assign)) {
    return false
  }

  if (on_top) {
    scheduled_hacks.push(...hacks_to_concat);
  }

  scheduled_hacks.push([grow_start, usable_servers[server_to_use].hostname,
    grow_ram / 2, ["grow", target.hostname]])

  target.addHack(grow_end)
  target.addStart(grow_start)

  return true;
}

// No end, we assume that we will only schedule hacks that begin instantly
function schedule_hack(ns: NS, target: HackableServer,
  usable_servers: UsableServer[], scheduled_hacks: [start: number, hostname: string, no_threads: number, script_Args: ScriptArg[]][], now: number, on_top = false): boolean {
  assert(now % WINDOW_SIZE === 0, "Window endtime at an incorrect point when scheduling hack")
  const weaken_offset = get_weaken_offset(ns, target);
  const grow_offset = get_grow_offset(ns, target);
  const hack_offset = get_hack_offset(ns, target);
  let first_weaken_end = now + ns.formulas.hacking.weakenTime(target, ns.getPlayer());
  first_weaken_end -= first_weaken_end % WINDOW_SIZE;
  first_weaken_end += weaken_offset;
  const hack_end = first_weaken_end - weaken_offset - WINDOW_SIZE;

  assert(target.minDifficulty === target.hackDifficulty, `${target.hostname} not set to correct difficulty, current 
    difficulty ${target.hackDifficulty} minimum ${target.minDifficulty}`)
  assert(target.moneyAvailable === target.moneyMax, `${target.hostname} not set to correct value, current 
    value ${target.moneyAvailable} maxiumum ${target.moneyMax}`)

  let hack_start = hack_end - ns.formulas.hacking.hackTime(target, ns.getPlayer()) - hack_offset;
  hack_start += WINDOW_SIZE - (hack_start % WINDOW_SIZE);
  const grow_cycle_end = first_weaken_end + (2 * WINDOW_SIZE) + (2 * weaken_offset) + grow_offset;
  const hacks_to_concat: [number, string, number, ScriptArg[]][] = []

  if (!target.check_slot(false, hack_start) || !target.check_slot(true, hack_end) ||
    (hack_offset !== 0 && target.check_slot(true, hack_end - 1))) {
    return false;
  }

  const prev_money = target.moneyAvailable
  target.moneyAvailable = 0.8 * target.moneyMax
  // this schedules the growth weakens before hacks - 
  // it probably isn't a problem if weaken prioritises smallest servers but think about it
  if (!schedule_growth(ns, target, usable_servers,
    on_top ? hacks_to_concat : scheduled_hacks, grow_cycle_end)) {
    target.moneyAvailable = prev_money
    return false
  }
  target.moneyAvailable = prev_money

  const target_tmp = structuredClone(ns.getServer(target.hostname))
  assertDefined(target_tmp.moneyMax, "Server not hackable - money max undefined")
  assertDefined(target_tmp.moneyAvailable, "Server not hackable - money avaialbe undefined")
  target_tmp.moneyAvailable = target_tmp.moneyMax
  target_tmp.hackDifficulty = target_tmp.minDifficulty

  const hack_ram = 2 * Math.ceil(((1 - HACK_PORTION) / ns.formulas.hacking.hackPercent(target_tmp, ns.getPlayer())) / 2)
  const server_to_use = server_to_run(hack_start, hack_end + WINDOW_SIZE, usable_servers, hack_ram);

  if (server_to_use === -1) {
    usable_servers.forEach((serv) => serv.restore())
    target.restore()
    return false
  }

  const to_assign = target.minDifficulty + ns.hackAnalyzeSecurity(hack_ram / 2)
  if (!schedule_weaken(ns, target, usable_servers,
    on_top ? hacks_to_concat : scheduled_hacks, first_weaken_end, to_assign)) {
    return false;
  }

  if (on_top) {
    scheduled_hacks.push(...hacks_to_concat);
  }

  scheduled_hacks.push([hack_start, usable_servers[server_to_use].hostname,
    hack_ram / 2, ["hack", target.hostname]])

  target.addHack(hack_end)
  target.addStart(hack_start)

  return true
}

// You look if an operation (with subsidiaries) could be started 
// seing if it fits on a server is as simple as getting the usable server and (start, end) interval
export function schedule_operation(ns: NS, target: HackableServer, usable_servers: UsableServer[], scheduled_hacks: [number, string, number, ScriptArg[]][], now: number): boolean {
  const weaken_offset = get_weaken_offset(ns, target);
  const end = now + WINDOW_SIZE * Math.floor(ns.formulas.hacking.weakenTime(target, ns.getPlayer()) / WINDOW_SIZE);
  switch (target.state) {
    case ServerState.SecurityNotPrepared:
      if (!schedule_weaken(ns, target, usable_servers, scheduled_hacks, end + weaken_offset)) {
        return false;
      }
      break;

    case ServerState.GrowthNotSetUp:
      if (!schedule_growth(ns, target, usable_servers, scheduled_hacks, end + weaken_offset, true)) {
        return false;
      }
      break;

    default:
      if (!schedule_hack(ns, target, usable_servers, scheduled_hacks, now, true)) {
        return false;
      }
      break;
  }

  scheduled_hacks.sort((h1, h2) => h1[0] - h2[0])
  usable_servers.forEach((serv) => serv.update())
  target.update()
  target.stateCheck = end + 10 * WINDOW_SIZE;
  return true;
}