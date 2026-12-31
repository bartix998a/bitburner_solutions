import { ServerState, HackableServer, UsableServer, WINDOW_SIZE, HACK_PORTION } from "./classes"
import { assert, assertDefined } from "../qol"
import { schedule_operation } from "./schedule"
import { map_servers, score_hackable_server } from "./mapping"
import { UsableCloudSever } from "./cloudServer";


const HACKING_SCRIPT = '/manager/hack.js'

function purchase_cloud(ns: NS, cloud_servers: Array<UsableCloudSever>) {
  let budget = ns.getPlayer().money
  while (
    cloud_servers
    .map((serv) => {
      let res = serv.tryUpgrade(ns, budget)
      budget = ns.getPlayer().money
      return res
    })
    .reduce((a, b) => a || b, false)
  ) {}

}

/** 
 * Runs the loop for managing the hacks.
 * @param {NS} ns 
 * @param {DateConstructor} date `Date` for normal use. May use another DateConstructor for testing. uses only the function `now`.
 * */
export async function manage(ns: NS, date: DateConstructor) :Promise<void> {
  const hackale_servers_tmp = new Set<Server>([]);
  const usable_servers_tmp = new Set<Server>([]);

  let cloud_servers: Array<UsableCloudSever> = 
  Array(ns.cloud.getServerLimit())
  .fill(0)
  .map((_, idx) => idx)
  .filter(
    (idx) => ns.cloud.getServerNames()
    .find((a) => a === String(idx)) === undefined
  )
  .toSpliced(0, ns.cloud.getServerNames().length)
  .map((a) => new UsableCloudSever(String(a), 0))
  .concat(
    ns.cloud.getServerNames()
    .map((hostname) => {
      let server = ns.getServer(hostname);
      assertDefined(server)
      assertDefined(server.maxRam)
      return new UsableCloudSever(hostname, server.maxRam)
    })
  )

  let now = date.now();
  if (now % WINDOW_SIZE !== 0) {
    await ns.sleep(WINDOW_SIZE - (now % WINDOW_SIZE))
    now = now + WINDOW_SIZE - (now % WINDOW_SIZE);
  }
  
  map_servers(ns, ns.getServer("home"), usable_servers_tmp, hackale_servers_tmp, [])
  const usable_servers: UsableServer[] = Array.from(usable_servers_tmp)
    .map((a: Server) => new UsableServer(a, now)).concat(cloud_servers);

  usable_servers.forEach((a) => {ns.scp(HACKING_SCRIPT, a.hostname)})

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
          ns.exec(HACKING_SCRIPT, a[1], a[2], ...a[3])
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

    // if (now % (100 * WINDOW_SIZE) === 0){
    //   purchase_cloud(ns, cloud_servers)
    // }

    const now_tmp = date.now()
    assert(now_tmp - now < WINDOW_SIZE, `Scheduling took too long, exec time ${now_tmp - now}, current time ${now_tmp},  window_start ${now}`)
    await ns.sleep(WINDOW_SIZE - (now_tmp % WINDOW_SIZE))
  }


}
