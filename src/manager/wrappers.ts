import { WINDOW_SIZE } from "./classes"
import { assert, assertDefined, roundTo } from "../qol";
import { ANSI } from "../colors";
import { CloudWrapper } from "./cloud_wrappers";
import { global_manager } from "./global_wrappers";

function getRandomInt(max: number, rng: () => number = Math.random) {
  return Math.floor(rng() * max);
}

function getPercievedTime(random = false) {
  return (global_manager.current_time) * (WINDOW_SIZE / 2) + (random ? getRandomInt((WINDOW_SIZE / 2) - 1) : 0)
}

export interface NSWrapper extends NS {

}

export class NSWrapper implements NSWrapper {
  activeProcesses: Array<[start: number, end: number, type: "grow" | "weaken" | "hack", effect: number, host: string, threads: number, target: string, effect_security: number]> = [];
  hosts : Map<string, Server> = new Map<string, Server>()
  disabled: Set<string> = new Set();
  rng :() => number = Math.random
  cloud: CloudWrapper;

  private getServerNoClone: (host? :string) => Server & {isOnline?: boolean;};

  updateProcesses() : void {
    this.activeProcesses
    .filter((a) => a[1] <= global_manager.current_time)
    .forEach((a) => {
      let host = this.hosts.get(a[4]);
      let target = this.hosts.get(a[6]);

      assertDefined(host)
      assert(host.ramUsed <= host.maxRam, `Too much ram used on host ${host.hostname}, ram ${host.ramUsed}, max ram ${host.maxRam}`)
      host.ramUsed -= 2 * a[5]
      assert(host.ramUsed >= 0, `Too much ram freed on host ${host.hostname}, ram ${host.ramUsed}, max ram ${host.maxRam}`)

      let target_dud = structuredClone(target)      

      assertDefined(target)
      assertDefined(target.hackDifficulty)
      assertDefined(target.minDifficulty)
      assertDefined(target.moneyAvailable)
      assertDefined(target.moneyMax)

      assertDefined(target_dud)
      assertDefined(target_dud.hackDifficulty)
      assertDefined(target_dud.minDifficulty)
      assertDefined(target_dud.moneyAvailable)
      assertDefined(target_dud.moneyMax)

      switch (a[2]) {
        case 'weaken':
          target.hackDifficulty = roundTo(Math.max(target_dud.minDifficulty, target_dud.hackDifficulty - this.formulas.hacking.weakenEffect(a[5])), 4)
          break
        case 'grow':
          target.hackDifficulty = roundTo(Math.max(target_dud.minDifficulty, target_dud.hackDifficulty + this.growthAnalyzeSecurity(a[5])), 4)
          target.moneyAvailable = roundTo(Math.min(target_dud.moneyMax, this.formulas.hacking.growAmount(target_dud, this.getPlayer(), a[5])), 4)
          break
        case 'hack':
          target.hackDifficulty = roundTo(Math.max(target_dud.minDifficulty, target_dud.hackDifficulty + this.hackAnalyzeSecurity(a[5])), 4)
          target.moneyAvailable = roundTo(Math.min(target_dud.moneyMax, target_dud.moneyAvailable * (1 - 
            (this.formulas.hacking.hackChance(target_dud, this.getPlayer()) * a[5] * this.formulas.hacking.hackPercent(target_dud, this.getPlayer()))
          )), 4)
          global_manager.current_money += target_dud.moneyAvailable - target.moneyAvailable
          break
      }
      if(!this.disabled.has('updateProcesses') && host.hostname === '5') {
        this.print(`\nFinishing process ${ANSI.magenta}${a[2]}${ANSI.reset} ${ANSI.white}threads ${a[5]}${ANSI.reset} ` + 
          `running from ${ANSI.red}${a[0] * WINDOW_SIZE / 2} to ${a[1] * WINDOW_SIZE / 2}${ANSI.reset} ` + 
          `on ${ANSI.cyan}${host.hostname} targeting ${target?.hostname}${ANSI.reset}\n` +
          `results:\n` + 
          `hack diffculty ${ANSI.white}${target.hackDifficulty}${ANSI.reset}, min difficulty ${ANSI.white}${target.minDifficulty}${ANSI.reset}\n` +
          `money available ${ANSI.white}${target.moneyAvailable}${ANSI.reset}, max money ${ANSI.white}${target.moneyMax}${ANSI.reset}\n` + 
          `${host.hostname} ram used ${host.ramUsed}, max ram ${host.maxRam}`)
      }
    })

    this.activeProcesses = this.activeProcesses.filter((a) => global_manager.current_time < a[1])
    return
  }

  constructor(ns: NS, rng: ()=> number = Math.random) {
    Object.assign(this, ns);
    this.cloud = new CloudWrapper(ns);
    this.rng = rng

    this.disableLog = (fn) => {
      this.disabled.add(fn)
      if (fn !== 'updateProcesses' && fn !== 'cloud') {
        ns.disableLog(fn)
      }
      if(fn === 'cloud') {
        this.cloud.disableLog = true
      }
    }

    this.getServerNoClone = (host? :string) => {
      if (!this.disabled.has('getServer')) {
        ns.print(`getServer: Getting ${host}`)
      }
      let cloud_tmp = this.cloud.cloudServers.find((a) => a.hostname === host)
      let server: Server & {isOnline?: boolean;}

      if (cloud_tmp === undefined) {
        server = structuredClone(ns.getServer(host))
        server.moneyAvailable = server.moneyMax !== undefined ? this.rng() * server.moneyMax : undefined
        server.hackDifficulty = server.baseDifficulty
        server.ramUsed = 0;
      } else {
        server = cloud_tmp
      }
      
      server = this.hosts.getOrInsert(server.hostname, server);
      return server;
    }

    /** 
     * @param host - the hostname of the server object shich should be returned. 
     * @returns Server object with hostname. Guaranteed to be a deep copy of the object monitored inside NSWrapper
    */
    this.getServer = (host? :string) => {
      return structuredClone(this.getServerNoClone(host));
    }

    this.sleep = (millis?) => {
      if (!this.disabled.has('sleep')) {
        ns.print(`sleep: sleeping ${millis ?? 0}`)
      }
      global_manager.current_time += Math.ceil((millis ?? 0) / (WINDOW_SIZE / 2)) - 1
      return Promise.resolve(true);
    }

    // We assume that we only call 2GB scripts, may redo for some other testing setups
    this.exec = (script: string, host: string, threadOrOptions?: number | RunOptions, ...args: ScriptArg[]) => {

      if (!this.disabled.has('exec') && host === '5') {
        ns.print(`exec: Creating  ${script} on host ${host}`);
        ns.print(`exec: threads ${threadOrOptions}`)
        ns.print(`exec: Args ${args.map((a) => String(a)).reduce((a,b) => a + " " + b)}`)
        ns.print(`exec: Start ${(global_manager.current_time - 1) * (WINDOW_SIZE / 2)}`)
      }

      let exec_time = 0;
      let end = 0;
      let effect = 0;
      let effect_secuirity = 0;
      const target_server = ns.getServer(String(args[1]));
      let host_server = this.getServerNoClone(host)

      const threads = threadOrOptions ?? 1;
      assert(typeof threads === "number", `threas not a number`)
      assert(Number.isInteger(threads), `number of threads specified ${threads} not an integer`);
      assert((host_server.maxRam - host_server.ramUsed) >= threads * 2, `Exec Not enough ram on host ` +
      `${host_server.hostname}, ram used ${host_server.ramUsed}, max ram ${host_server.maxRam} to launch ${threads} threads with args ${args} at a point ${getPercievedTime()}`);
      assert(host_server.ramUsed >= 0, `ram used not a sane number`)
      host_server.ramUsed += 2 * threads

      assertDefined(target_server.hackDifficulty);
      assertDefined(target_server.minDifficulty);
      target_server.hackDifficulty = target_server.minDifficulty;

      assertDefined(target_server.moneyAvailable);
      assertDefined(target_server.moneyMax)
      target_server.moneyAvailable = target_server.moneyMax;
      

      const filtered_elements = args
      .map((a) => String(a))
      .filter((a) => ["grow", "weaken", 'hack'].indexOf(a) > -1);
      
      assert(filtered_elements.length === 1, `Wrong options setting`)
      let element = filtered_elements[0]
      assert(element === "grow" || element === "weaken" || element === "hack")

      switch (filtered_elements[0]) {
        case "grow":
          exec_time = ns.formulas.hacking.growTime(target_server, ns.getPlayer());
          effect = ns.formulas.hacking.growPercent(target_server, threads, ns.getPlayer());
          effect_secuirity = ns.hackAnalyzeSecurity(threads)
          break;

        case "weaken":
          exec_time = ns.formulas.hacking.weakenTime(target_server, ns.getPlayer());
          effect_secuirity = ns.weakenAnalyze(threads);
          effect = 0
          break;

        case "hack":
          exec_time = ns.formulas.hacking.hackTime(target_server, ns.getPlayer());
          effect = threads * ns.formulas.hacking.hackPercent(target_server, ns.getPlayer());
          effect_secuirity = ns.hackAnalyzeSecurity(threads)
          break;
      }

      end = Math.floor(exec_time / WINDOW_SIZE) 
      + ((exec_time / WINDOW_SIZE - Math.floor(exec_time / WINDOW_SIZE) < 0.5) ? 0 : 1);
      end *= 2

      this.activeProcesses.push([global_manager.current_time - 1, (global_manager.current_time - 1) + end, element, effect, host, threads, String(args[1]), effect_secuirity])

      return 0;
    }

    this.getPlayer = () => {
      let player = ns.getPlayer();
      player.money = global_manager.current_money;
      return player;
    }
  }
}

export interface DateWrapper extends DateConstructor {
  ns: NSWrapper;
}

export class DateWrapper implements DateWrapper {
  ns: NSWrapper;
  limit: number;
  private disabledLogs = false;

  constructor(ns: NSWrapper, limit = 10000) {
    global_manager.current_time = 0;
    this.ns = ns;
    this.limit = limit
  }

  disableLogs() : void {
    this.disabledLogs = true;
  }

  now() : number {
    if(global_manager.current_time >= this.limit) {
      throw new Error('Forceful shutdown to avoid infinite loop')
    }

    const result = getPercievedTime(true)
    global_manager.current_time++;
    this.ns.updateProcesses();

    if(!this.disabledLogs) {
      this.ns.print(`now: Percieved time ${result} current internal time ${global_manager.current_time}`)
    }
    
    return result;
  }
}